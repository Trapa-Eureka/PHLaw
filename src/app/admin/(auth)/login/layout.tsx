// /admin/login 은 사이드바 레이아웃 없이 독립 렌더
export default function LoginLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>
}
