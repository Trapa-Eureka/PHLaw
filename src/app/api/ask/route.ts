import { NextRequest, NextResponse } from "next/server";
import Anthropic from "@anthropic-ai/sdk";
import { createServiceClient, createClient } from "@/lib/supabase/server";
import { embedQuery } from "@/lib/embed";
import { getClientIp, hashIp } from "@/lib/rateLimit";
import { askLaya, type LayaResponse } from "@/lib/laya";
import { redactLegalText } from "@/lib/redactLegalText";
import { prepareExternalAiText } from "@/lib/externalAi";

const anthropic = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

const LIMIT_ANON = 10;
const LIMIT_LOGGEDIN = 7;

type ImageBlock = {
  data: string;
  mediaType: "image/jpeg" | "image/png" | "image/webp";
};

// ── ② 질문 유형 감지 → 동적 threshold ───────────────
function detectQueryType(
  q: string,
  legalDomain?: string,
): { threshold: number } {
  const specific =
    /\b(G\.?R\.?\s*(No\.?)?\s*\d+|IN\s+RE\s*:|RA\s*\d+|PD\s*\d+|EO\s*\d+|CA\s*\d+|Republic\s+Act\s+\d+|Presidential\s+Decree\s+\d+)/i;
  if (specific.test(q)) return { threshold: 0.4 };
  if (
    legalDomain === "licensing_transport" ||
    legalDomain === "procedure" ||
    legalDomain === "immigration"
  ) {
    return { threshold: 0.25 };
  }
  return { threshold: specific.test(q) ? 0.4 : 0.2 };
}

// ── ③ 질문 전처리 (query expansion) ─────────────────
function expandQuery(q: string, legalDomain?: string): string {
  const trimmed = q.trim();
  const terms = [trimmed];

  if (
    /G\.?R\.?\s*(No\.?)?\s*\d+/i.test(trimmed) ||
    /IN\s+RE\s*:/i.test(trimmed)
  ) {
    terms.push("Philippine Supreme Court jurisprudence case decision ruling");
  }
  if (/\b(RA|PD|EO|CA)\s*\d+/i.test(trimmed)) {
    terms.push("Philippine law statute provisions");
  }
  if (legalDomain === "licensing_transport") {
    terms.push(
      "Philippines LTO Land Transportation Office foreign driver license conversion",
      "Philippine driver license requirements documents fees application procedure",
    );
  }
  if (legalDomain === "procedure") {
    terms.push(
      "Philippine government procedure requirements documents fees application",
    );
  }
  if (legalDomain === "immigration") {
    terms.push("Philippines foreigner visa residency Bureau of Immigration");
  }
  return terms.join(" ");
}

// ── ⑦ 번호 기반 직접 DB 조회 (GR/RA/PD/EO 패턴 감지) ──
type DirectResult = {
  contextBlocks: string[];
  citations: {
    type: string;
    id: string;
    title: string;
    refNo: string | null;
  }[];
};
async function directLookup(
  question: string,
  service: ReturnType<typeof createServiceClient>,
): Promise<DirectResult> {
  const blocks: string[] = [];
  const cites: DirectResult["citations"] = [];

  // GR 번호 → 판례 직접 조회
  const grMatch = question.match(/G\.?R\.?\s*(?:No\.?)?\s*(\d+)/i);
  if (grMatch) {
    const { data } = await service
      .from("jurisprudence")
      .select("id, gr_no, title, facts, ruling, ratio")
      .ilike("gr_no", `%${grMatch[1]}%`)
      .limit(1)
      .maybeSingle();
    if (data) {
      const parts: string[] = [];
      if (data.ruling) parts.push(`RULING: ${redactLegalText(data.ruling.slice(0, 900))}`);
      if (data.facts) parts.push(`FACTS: ${redactLegalText(data.facts.slice(0, 600))}`);
      if (data.ratio) parts.push(`RATIO: ${redactLegalText(data.ratio.slice(0, 400))}`);
      if (parts.length) {
        blocks.push(
          `[DIRECT MATCH — CASE] ${data.gr_no} — ${data.title}\n${parts.join("\n")}`,
        );
        cites.push({
          type: "case",
          id: data.id,
          title: data.title,
          refNo: data.gr_no,
        });
      }
    }
  }

  // RA/PD/EO 번호 → 법령 직접 조회
  const lawMatch = question.match(/\b(RA|PD|EO|CA)\s*(\d+)/i);
  if (lawMatch) {
    const colMap: Record<string, string> = {
      RA: "republic_act_no",
      PD: "presidential_decree_no",
      EO: "executive_order_no",
      CA: "republic_act_no",
    };
    const col = colMap[lawMatch[1].toUpperCase()] ?? "republic_act_no";
    const { data } = await service
      .from("laws")
      .select("id, title, republic_act_no, raw_text, markdown_content")
      .ilike(col, `%${lawMatch[2]}%`)
      .limit(1)
      .maybeSingle();
    if (data) {
      const text = data.markdown_content ?? data.raw_text ?? "";
      const snippet = text.slice(0, 1500).replace(/\s+/g, " ");
      if (snippet.length > 50) {
        blocks.push(`[DIRECT MATCH — LAW] ${data.title}\n${snippet}`);
        cites.push({
          type: "law",
          id: data.id,
          title: data.title,
          refNo: data.republic_act_no,
        });
      }
    }
  }

  return { contextBlocks: blocks, citations: cites };
}

export async function POST(req: NextRequest) {
  try {
    // Body size limit: 질문 텍스트 + 이미지 base64 포함 최대 2MB
    const contentLength = parseInt(
      req.headers.get("content-length") ?? "0",
      10,
    );
    if (contentLength > 2 * 1024 * 1024) {
      return NextResponse.json(
        { error: "Request payload too large (max 2MB)" },
        { status: 413 },
      );
    }

    const body = await req.json();
    const { question, images } = body as {
      question: string;
      images?: ImageBlock[];
    };

    if (
      !question ||
      typeof question !== "string" ||
      question.trim().length < 5
    ) {
      return NextResponse.json(
        { error: "Question too short." },
        { status: 400 },
      );
    }
    if (question.length > 500) {
      return NextResponse.json(
        { error: "Question too long (max 500 characters)." },
        { status: 400 },
      );
    }

    // 외부 AI에는 개인정보를 마스킹하고 길이를 제한한 질문만 전달한다.
    // 원래 질문은 로그인 사용자 히스토리 용도로만 사용한다.
    const externalQuestion = prepareExternalAiText(question, 500);

    // Laya is optional: if it is unavailable, retain the existing RAG + Claude flow.
    let triage: LayaResponse | null = null;
    try {
      triage = await askLaya(externalQuestion, {
        intent: {
          type: "choice",
          instructions:
            "What is the primary intent of this Philippine legal question?",
          criteria: {
            law_lookup: "The user asks about a statute or legal provision",
            case_lookup: "The user asks about a court case or jurisprudence",
            procedure: "The user asks about legal procedure",
            general: "General legal information",
          },
        },
        legal_domain: {
          type: "choice",
          instructions: "What legal domain does this question belong to?",
          criteria: {
            statute: "A question about a statute or Republic Act",
            jurisprudence: "A question about a Supreme Court case",
            procedure:
              "A question about a legal process or government procedure",
            licensing_transport:
              "A question about driving, vehicles, or transport licensing",
            labor: "A question about employment or labor",
            tax: "A question about taxation or revenue",
            immigration: "A question about visas, foreigners, or immigration",
            other: "Another legal domain",
          },
        },
        urgency: {
          type: "score",
          instructions: "How urgent is this legal request?",
          criteria: ["low", "medium", "high"],
        },
        needs_human_review: {
          type: "noul",
          instructions:
            "Does this request require review by a licensed attorney?",
        },
      });
    } catch (error) {
      console.warn(
        "[/api/ask] Laya unavailable; continuing without triage:",
        error,
      );
    }

    // 클라이언트가 보낸 이미지 블록을 런타임 검증 — 허용 mediaType + base64 문자열만 통과
    const ALLOWED_MEDIA = new Set(["image/jpeg", "image/png", "image/webp"]);
    const imageBlocks: ImageBlock[] = (Array.isArray(images) ? images : [])
      .filter(
        (img): img is ImageBlock =>
          !!img &&
          typeof img.data === "string" &&
          img.data.length > 0 &&
          typeof img.mediaType === "string" &&
          ALLOWED_MEDIA.has(img.mediaType),
      )
      .slice(0, 3);

    // ── 0. 사용자 확인 + 일일 제한 체크 ─────────────────
    const supabaseAuth = await createClient();
    const {
      data: { user },
    } = await supabaseAuth.auth.getUser();

    const rawIp = getClientIp(req);
    const ipHash = await hashIp(rawIp);
    const limit = user ? LIMIT_LOGGEDIN : LIMIT_ANON;

    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);

    const service = createServiceClient();

    const countQuery = user
      ? service
          .from("ask_log")
          .select("*", { count: "exact", head: true })
          .eq("user_id", user.id)
          .gte("created_at", todayStart.toISOString())
      : service
          .from("ask_log")
          .select("*", { count: "exact", head: true })
          .eq("ip_hash", ipHash)
          .gte("created_at", todayStart.toISOString());

    const { count } = await countQuery;
    const usedCount = count ?? 0;

    if (usedCount >= limit) {
      return NextResponse.json(
        {
          error: "daily_limit",
          remaining: 0,
          limit,
          isLoggedIn: !!user,
        },
        { status: 429 },
      );
    }

    const legalDomain = triage?.answers?.legal_domain?.choice ?? "other";
    const intent = triage?.answers?.intent?.choice ?? "general";
    const searchPlan = {
      includeJurisprudence:
        intent === "case_lookup" || legalDomain === "jurisprudence",
      includeAdminIssuances:
        intent === "procedure" ||
        [
          "procedure",
          "licensing_transport",
          "immigration",
          "labor",
          "tax",
        ].includes(legalDomain),
    };

    // ── 1. RAG: 관련 법령 + 판례 + 행정발행물 검색 ──────────────
    // ② 질문 유형 감지 → 동적 threshold / ③ query expansion
    const { threshold } = detectQueryType(question, legalDomain);
    const expandedQuery = expandQuery(externalQuestion, legalDomain);

    if (process.env.NODE_ENV !== "production") {
      console.info("[/api/ask] Laya/search plan", {
        intent,
        legalDomain,
        threshold,
        includeJurisprudence: searchPlan.includeJurisprudence,
        includeAdminIssuances: searchPlan.includeAdminIssuances,
      });
    }

    // ⑦ 번호 기반 직접 조회 (GR/RA/PD/EO → 정확 매칭 우선)
    const direct = await directLookup(question, service);
    const contextBlocks: string[] = [...direct.contextBlocks];
    const citations: {
      type: string;
      id: string;
      title: string;
      refNo: string | null;
    }[] = [...direct.citations];
    const directIds = new Set(direct.citations.map((c) => c.id));

    const emb = await embedQuery(expandedQuery);

    if (emb) {
      const embStr = `[${emb.join(",")}]`;

      const [lawsRes, casesRes, chunksRes, refRes, adminRes] =
        await Promise.allSettled([
          service.rpc("match_laws", {
            query_embedding: embStr,
            match_count: 5,
            match_threshold: threshold,
          }),
          searchPlan.includeJurisprudence
            ? service.rpc("match_jurisprudence", {
                query_embedding: embStr,
                match_count: 5,
                match_threshold: threshold,
              })
            : Promise.resolve({ data: [], error: null }),
          service.rpc("match_law_chunks", {
            // ⑤ 조항 단위 정밀 검색
            query_embedding: embStr,
            match_count: 5,
            match_threshold: threshold,
          }),
          service.rpc("match_reference_materials", {
            // 참고자료 (교재·리뷰어·SC개별의견)
            query_embedding: embStr,
            match_count: 4,
            match_threshold: 0.35,
          }),
          searchPlan.includeAdminIssuances
            ? service.rpc("match_admin_issuances", {
                query_embedding: embStr,
                match_count: 8,
                match_threshold: 0.25,
              })
            : Promise.resolve({ data: [], error: null }),
        ]);

      type AdminIssuanceRow = {
        id: string;
        issuing_agency: string;
        issuance_type: string;
        issuance_no: string | null;
        title: string;
        date_issued: string | null;
        source_url: string;
        markdown_content: string | null;
        similarity: number;
      };
      const adminRows =
        adminRes.status === "fulfilled"
          ? ((adminRes.value.data ?? []) as AdminIssuanceRow[])
          : [];
      for (const row of adminRows) {
        const content = (row.markdown_content ?? "")
          .slice(0, 1600)
          .replace(/\s+/g, " ");
        if (content.length <= 50) continue;
        contextBlocks.push(
          `[ADMINISTRATIVE ISSUANCE] ${row.issuing_agency} ${row.issuance_no ?? ""} — ${row.title}\n${content}`,
        );
        citations.push({
          type: "admin_issuance",
          id: row.id,
          title: row.title,
          refNo: row.issuance_no,
        });
      }

      // 임시 로그 추가
      if (searchPlan.includeAdminIssuances) {
        if (adminRes.status === "rejected") {
          console.error(
            "[/api/ask] admin issuance RPC failed:",
            adminRes.reason,
          );
        } else if (adminRes.value.error) {
          console.error(
            "[/api/ask] admin issuance RPC error:",
            adminRes.value.error,
          );
        }

        console.info("[/api/ask] admin issuance rows:", adminRows.length);
      } else {
        console.info("[/api/ask] admin issuance search skipped");
      }

      // ⑤ law_chunks 먼저 처리 → chunkCoveredLawIds 확보 후 법령 중복 제외에 활용
      type ChunkRow = {
        id: string;
        law_id: string;
        law_title: string;
        ref_no: string | null;
        chunk_type: string;
        article_no: string | null;
        section_no: string | null;
        chunk_title: string | null;
        content: string;
        similarity: number;
      };
      const chunkRows =
        chunksRes.status === "fulfilled"
          ? ((chunksRes.value.data ?? []) as ChunkRow[])
          : [];
      const chunkCoveredLawIds = new Set<string>();
      if (chunkRows.length > 0) {
        const byLaw = new Map<string, ChunkRow[]>();
        for (const ch of chunkRows) {
          if (directIds.has(ch.law_id)) continue;
          if (!byLaw.has(ch.law_id)) byLaw.set(ch.law_id, []);
          byLaw.get(ch.law_id)!.push(ch);
        }
        for (const [lawId, chunks] of byLaw) {
          chunkCoveredLawIds.add(lawId);
          const header = `[LAW SECTIONS] ${chunks[0].ref_no ?? ""} — ${chunks[0].law_title}`;
          const body = chunks
            .map((ch) => {
              const loc = [
                ch.article_no ? `Art. ${ch.article_no}` : null,
                ch.section_no ? `Sec. ${ch.section_no}` : null,
                ch.chunk_title ?? null,
              ]
                .filter(Boolean)
                .join(", ");
              return `${loc ? `[${loc}] ` : ""}${ch.content.slice(0, 600)}`;
            })
            .join("\n");
          contextBlocks.push(`${header}\n${body}`);
          citations.push({
            type: "law",
            id: lawId,
            title: chunks[0].law_title,
            refNo: chunks[0].ref_no,
          });
        }
      }

      // 법령 전체 문서 — chunk로 이미 커버된 법령은 제외
      const lawRows =
        lawsRes.status === "fulfilled"
          ? ((lawsRes.value.data ?? []) as {
              id: string;
              title: string;
              republic_act_no?: string;
              similarity: number;
            }[])
          : [];
      if (lawRows.length > 0) {
        const lawIds = lawRows.map((l) => l.id);
        const { data: fbScores } = await service
          .from("law_feedback_scores")
          .select("law_id, score")
          .in("law_id", lawIds);
        const fbMap: Record<string, number> = {};
        for (const fb of fbScores ?? []) fbMap[fb.law_id] = Number(fb.score);

        const { data: lawDetails } = await service
          .from("laws")
          .select("id, title, republic_act_no, raw_text, markdown_content")
          .in("id", lawIds);
        const lawDetailMap = Object.fromEntries(
          (lawDetails ?? []).map(
            (l: {
              id: string;
              title: string;
              republic_act_no: string | null;
              raw_text: string | null;
              markdown_content: string | null;
            }) => [l.id, l],
          ),
        );

        // ⑥ 재랭킹: similarity + 피드백 + 콘텐츠 길이 보너스 / chunk·직접 조회 중복 제외
        const rerankedLaws = [...lawRows]
          .filter((l) => !directIds.has(l.id) && !chunkCoveredLawIds.has(l.id))
          .sort((a, b) => {
            const lawA = lawDetailMap[a.id];
            const lawB = lawDetailMap[b.id];
            const qualA = Math.min(
              (lawA?.markdown_content ?? lawA?.raw_text ?? "").length / 5000,
              0.1,
            );
            const qualB = Math.min(
              (lawB?.markdown_content ?? lawB?.raw_text ?? "").length / 5000,
              0.1,
            );
            return (
              b.similarity +
              (fbMap[b.id] ?? 0) * 0.05 +
              qualB -
              (a.similarity + (fbMap[a.id] ?? 0) * 0.05 + qualA)
            );
          });

        for (const row of rerankedLaws) {
          const law = lawDetailMap[row.id];
          if (!law) continue;
          const text = law.markdown_content ?? law.raw_text ?? "";
          const snippet = text.slice(0, 2000).replace(/\s+/g, " ");
          if (snippet.length > 50) {
            contextBlocks.push(`[LAW] ${law.title}\n${snippet}`);
            citations.push({
              type: "law",
              id: law.id,
              title: law.title,
              refNo: law.republic_act_no ?? null,
            });
          }
        }
      }

      // ④ 판례: raw_text 없음 → facts/ruling/ratio/markdown_content 사용
      const caseRows =
        casesRes.status === "fulfilled"
          ? ((casesRes.value.data ?? []) as {
              id: string;
              title: string;
              gr_no: string;
              similarity: number;
            }[])
          : [];
      if (caseRows.length > 0) {
        const { data: caseDetails } = await service
          .from("jurisprudence")
          .select("id, gr_no, title, facts, ruling, ratio, markdown_content")
          .in(
            "id",
            caseRows.map((c) => c.id),
          );
        const caseDetailMap = Object.fromEntries(
          (caseDetails ?? []).map(
            (c: {
              id: string;
              gr_no: string;
              title: string;
              facts: string | null;
              ruling: string | null;
              ratio: string | null;
              markdown_content: string | null;
            }) => [c.id, c],
          ),
        );
        // ⑥ 판례 재랭킹: 구조화된 필드 보유 여부로 품질 가중치
        const rerankedCases = [...caseRows]
          .filter((c) => !directIds.has(c.id))
          .sort((a, b) => {
            const ca = caseDetailMap[a.id];
            const cb = caseDetailMap[b.id];
            const qualA =
              (ca?.ruling ? 0.05 : 0) +
              (ca?.facts ? 0.03 : 0) +
              (ca?.ratio ? 0.02 : 0);
            const qualB =
              (cb?.ruling ? 0.05 : 0) +
              (cb?.facts ? 0.03 : 0) +
              (cb?.ratio ? 0.02 : 0);
            return b.similarity + qualB - (a.similarity + qualA);
          });

        for (const row of rerankedCases) {
          const c = caseDetailMap[row.id];
          if (!c) continue;
          // 구조화 필드 우선, 없으면 markdown_content 폴백
          const parts: string[] = [];
          if (c.ruling) parts.push(`RULING: ${redactLegalText(c.ruling.slice(0, 900))}`);
          if (c.facts) parts.push(`FACTS: ${redactLegalText(c.facts.slice(0, 600))}`);
          if (c.ratio) parts.push(`RATIO: ${redactLegalText(c.ratio.slice(0, 400))}`);
          if (!parts.length && c.markdown_content)
            parts.push(redactLegalText(c.markdown_content.slice(0, 1200)));
          const snippet = parts.join("\n").replace(/\s+/g, " ");
          const caseContext =
            snippet.length > 50
              ? `[CASE] ${c.gr_no} — ${c.title}\n${snippet}`
              : `[CASE] ${c.gr_no} — ${c.title}`;
          contextBlocks.push(caseContext);
          citations.push({
            type: "case",
            id: c.id,
            title: c.title,
            refNo: c.gr_no,
          });
        }
      }

      // ── 참고자료 (교재·리뷰어·SC개별의견) ──────────────────
      type RefRow = {
        id: string;
        title: string;
        author: string | null;
        law_subject: string | null;
        category: string;
        source_type: string;
        content: string | null;
        content_snippet: string | null;
        source_file: string | null;
        similarity: number;
      };
      const refRows =
        refRes.status === "fulfilled"
          ? ((refRes.value.data ?? []) as RefRow[])
          : [];
      const refCitations: {
        title: string;
        author: string | null;
        category: string;
      }[] = [];

      if (refRows.length > 0) {
        const publicRows = refRows.filter(
          (r) => r.source_type === "public_domain",
        );
        const referenceRows = refRows.filter(
          (r) => r.source_type === "reference",
        );

        // 공개 자료 (SC개별의견, 소송규칙): 전문 컨텍스트로 전달
        for (const r of publicRows) {
          const body = (r.content ?? r.content_snippet ?? "")
            .slice(0, 800)
            .replace(/\s+/g, " ");
          if (body.length > 50) {
            const label = r.author ? `${r.title} (${r.author})` : r.title;
            contextBlocks.push(
              `[REFERENCE: ${r.category.toUpperCase()}] ${label}\n${body}`,
            );
          }
          if (!refCitations.find((rc) => rc.title === r.title))
            refCitations.push({
              title: r.title,
              author: r.author,
              category: r.category,
            });
        }

        // 저작권 자료 (교재·리뷰어): 메타데이터만 → Claude가 자체 지식으로 답변 + 출처 표시
        if (referenceRows.length > 0) {
          const refMeta = referenceRows
            .map((r) => {
              const author = r.author ? ` by ${r.author}` : "";
              const snippet = r.content_snippet
                ? ` — "${r.content_snippet.slice(0, 150)}"`
                : "";
              return `• ${r.title}${author}${snippet}`;
            })
            .join("\n");
          contextBlocks.push(
            `[REFERENCE MATERIALS — cite these in your answer, paraphrase only, do not quote verbatim]\n${refMeta}`,
          );
          for (const r of referenceRows) {
            if (!refCitations.find((rc) => rc.title === r.title))
              refCitations.push({
                title: r.title,
                author: r.author,
                category: r.category,
              });
          }
        }
      }
    }

    // ── 2. Claude 답변 생성 (이미지 있으면 vision 포함) ──
    const context =
      contextBlocks.length > 0
        ? `\n\nRelevant Philippine legal references:\n${contextBlocks.join("\n\n---\n")}`
        : "";

    const triageContext = triage?.answers
      ? `\n\nInternal request triage (do not mention this classification to the user):\n${JSON.stringify(triage.answers)}`
      : "";

    const systemPrompt = `You are a Philippine legal information assistant for PHLaw.

Answer accurately and thoroughly based on the Philippine legal references provided.
- If the provided context contains the specific law or case being asked about, base your answer primarily on that context and cite it explicitly.
- If the specific case or law is NOT in the provided context, clearly state: "This specific case/law is not currently in the PHLaw database." Then answer based on your general knowledge of Philippine law, labeling it as such.
- For [REFERENCE: SC_OPINION] blocks: treat as primary source, cite the GR number and justice name.
- For [REFERENCE: RULES_OF_COURT] or [REFERENCE: CODAL] blocks: treat as primary source, cite directly.
- For [REFERENCE MATERIALS] blocks (textbooks/bar reviewers): USE as background knowledge to improve your answer quality. PARAPHRASE the concepts — do NOT quote verbatim. Cite the author and title naturally (e.g., "As Reyes notes in Criminal Law...").
- Scope: Answer questions about the content, interpretation, and application of Philippine statutes, codal provisions, rules, and decided jurisprudence. If asked to evaluate, endorse, criticize, or rule on the constitutionality, competence, motives, or performance of any current or past administration, official, agency, political party, or any pending or proposed bill, do NOT give a personal opinion or verdict. Instead, neutrally describe the relevant legal framework and any final, published Supreme Court ruling directly on point, and note that whether something is constitutional is for the courts to decide.
- Neutrality: Maintain a strictly neutral, descriptive tone. State laws and decided cases as facts; never offer political commentary or evaluate any person, party, or government body.
- Balance: When a question touches a contested constitutional or policy issue, present the legal arguments on BOTH sides even-handedly — including that constitutional rights are not absolute, that the State may have legitimate and judicially recognized interests, and that some restrictions have been upheld. Do NOT present only the arguments for invalidity. Avoid loaded or evaluative words such as "overreach", "abuse", "crackdown", "crony", or "regime"; use neutral terms like "regulation", "restriction", or "measure".
- Closing: For any question asking whether a law or bill is constitutional or valid, end by plainly stating that this determination rests with the courts, and that absent a final Supreme Court ruling on that specific measure, no constitutionality conclusion can be drawn here.
- Limit the general-knowledge fallback above to settled, well-established legal doctrine. For unsettled, contested, or politically charged constitutional questions, do not speculate — state that it is a matter for the courts and point to the relevant constitutional provision.
- Citation discipline: Never invent or guess case names, G.R. numbers, dates, or statutory citations. Cite a G.R. number ONLY if it appears in the provided context or you are certain it is correct; if unsure of the exact number, refer to the case by name and doctrine WITHOUT attaching a number rather than risk a wrong citation. Never attach a quotation to a bare G.R. number you are not certain of.
- Cite the GR number and year for cases, and the RA/PD/EO number for laws.
- Always note that this is for informational purposes only and not legal advice.
- Do not provide legal representation, a personalized legal opinion, a definitive case assessment, or a prediction of whether the user will win or lose.
- Do not tell the user that a specific action is definitely legal or illegal without identifying the applicable source and clearly stating relevant uncertainty.
- Do not give a personalized legal strategy or direct the user to plead, sign, submit, transfer property, waive rights, or take another legally consequential action as if the outcome were certain.
- For questions about a specific person's situation, explain the general legal framework and the facts that may change the analysis, then recommend consulting a licensed Philippine attorney or the relevant government agency.
- Use this answer structure whenever practical:
  1. General information
  2. Relevant legal sources
  3. Important limitations or uncertainty
  4. What the user should verify
  5. When professional or official assistance may be needed
- For government-procedure questions, including foreign driver's-license conversion, describe the process only as a general summary based on the retrieved references. Explicitly state that requirements may vary based on nationality, visa or residency status, reciprocity, document validity, vehicle or license category, and current agency practice. Tell the user to confirm the current requirements directly with the responsible agency, such as the LTO.
- Avoid definitive wording such as "You are eligible," "You can legally drive for [a specific period]," "You only need these documents," "Your application will be approved," or "You do not need a lawyer." Prefer qualified wording such as "may," "generally," "the available reference indicates," and "confirm with the relevant agency."
- If asked about specific legal situations, recommend consulting a licensed Philippine attorney.`;

    // 이미지가 있으면 content 배열로 구성 (vision), 없으면 텍스트만
    type SdkMediaType = "image/jpeg" | "image/png" | "image/gif" | "image/webp";

    const userContent: Anthropic.MessageParam["content"] = [
      ...imageBlocks.map((img) => ({
        type: "image" as const,
        source: {
          type: "base64" as const,
          media_type: img.mediaType as SdkMediaType,
          data: img.data,
        },
      })),
      { type: "text" as const, text: `Question: ${externalQuestion}${context}` },
    ];

    // ── 3. 사용 기록 선점 저장 (M9: AI 호출 전 기록 — 타임아웃 시 한도 우회 방지)
    // AI 응답 성공 여부와 무관하게 quota 차감 보장
    const { error: logErr } = await service.from("ask_log").insert({
      user_id: user?.id ?? null,
      ip_hash: user ? null : ipHash,
    });
    if (logErr) console.error("[/api/ask] log insert failed:", logErr);

    const message = await anthropic.messages.create({
      model: "claude-sonnet-4-6",
      max_tokens: 1200,
      system: systemPrompt + triageContext,
      messages: [{ role: "user", content: userContent }],
    });

    const answer =
      message.content[0].type === "text" ? message.content[0].text : "";

    // 개인정보 최소화: 로그인 사용자만 질문/답변 히스토리를 저장한다.
    // 비로그인 사용자는 위의 ask_log에 사용량 제한용 최소 정보만 기록한다.
    let savedId: string | null = null;
    if (user) {
      const { data: saved, error: histErr } = await service
        .from("ask_history")
        .insert({
          user_id: user.id,
          question: question.trim(),
          answer,
          citations: citations.slice(0, 4),
        })
        .select("id")
        .single();
      if (histErr) console.error("[/api/ask] history save failed:", histErr);
      else savedId = saved?.id ?? null;
    }

    const remaining = limit - usedCount - 1;

    return NextResponse.json({
      answer,
      citations: citations.slice(0, 4),
      hasContext: contextBlocks.length > 0,
      remaining,
      limit,
      isLoggedIn: !!user,
      savedId,
    });
  } catch (err) {
    console.error("[/api/ask]", err);
    return NextResponse.json(
      { error: "Failed to generate answer." },
      { status: 500 },
    );
  }
}
