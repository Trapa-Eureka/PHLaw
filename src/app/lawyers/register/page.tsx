"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowLeft, CheckCircle, UserPlus, AlertTriangle } from "lucide-react";
import {
  SPECIALIZATIONS,
  PH_CITIES,
  FREE_LISTING_LIMIT,
} from "@/data/lawyerData";
import LawyerPhotoUpload from "@/components/LawyerPhotoUpload";

export default function LawyerRegisterPage() {
  const [form, setForm] = useState({
    name: "",
    email: "",
    phone: "",
    office_name: "",
    address: "",
    city: "",
    region: "",
    specializations: [] as string[],
    bio: "",
    years_experience: "",
    law_school: "",
    roll_number: "",
    ibp_chapter: "",
    website_url: "",
    linkedin_url: "",
    profile_photo_url: "" as string | null,
  });

  const [loading, setLoading] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState("");

  function handleChange(
    e: React.ChangeEvent<
      HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement
    >,
  ) {
    setForm((f) => ({ ...f, [e.target.name]: e.target.value }));
  }

  function toggleSpec(spec: string) {
    setForm((f) => ({
      ...f,
      specializations: f.specializations.includes(spec)
        ? f.specializations.filter((s) => s !== spec)
        : [...f.specializations, spec],
    }));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (form.specializations.length === 0) {
      setError("Please select at least one practice area.");
      return;
    }
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/lawyers/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          years_experience: form.years_experience
            ? parseInt(form.years_experience)
            : null,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error ?? "Submission failed. Please try again.");
      } else {
        setSubmitted(true);
      }
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  if (submitted) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center px-4">
        <div className="max-w-md w-full bg-white rounded-2xl border border-gray-200 p-8 text-center">
          <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
            <CheckCircle className="w-8 h-8 text-green-600" />
          </div>
          <h2 className="text-xl font-bold text-gray-900 mb-2">
            Application Received!
          </h2>
          <p className="text-sm text-gray-500 mb-6 leading-relaxed">
            Thank you for registering. Your listing will be reviewed and
            activated within <strong>1–2 business days</strong>. We'll notify
            you at <strong>{form.email}</strong> once approved.
          </p>
          <Link
            href="/lawyers"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700 transition-colors"
          >
            View Lawyer Directory
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="fixed top-0 left-0 right-0 z-50 bg-white border-b border-gray-200 px-4 py-4">
        <div className="max-w-3xl mx-auto flex items-center gap-3">
          <Link href="/" className="hover:opacity-75 transition-opacity">
            <h1 className="text-xl font-bold text-gray-900 leading-tight">
              PH-Law
            </h1>
            <p className="text-xs text-gray-500">
              Philippine Laws, Cases & Issuances
            </p>
          </Link>
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-4 pt-28 pb-16">
        <Link
          href="/lawyers"
          className="inline-flex items-center gap-1.5 text-sm text-gray-500 hover:text-blue-600 mb-6 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" /> Lawyer Directory
        </Link>

        {/* Header */}
        <div className="mb-6">
          <div className="flex items-center gap-2 mb-1">
            <UserPlus className="w-5 h-5 text-blue-600" />
            <h2 className="text-2xl font-bold text-gray-900">
              List Your Practice
            </h2>
          </div>
          <p className="text-sm text-gray-500">
            The first <strong>{FREE_LISTING_LIMIT} attorneys</strong> to
            register receive a free permanent listing on PH-Law. After the
            limit, listings will be ₱999–₱2,999/month.
          </p>
        </div>

        {/* Free listing notice */}
        <div className="bg-blue-50 border border-blue-200 rounded-xl px-4 py-3 mb-6 flex items-start gap-2">
          <CheckCircle className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
          <p className="text-xs text-blue-800 leading-relaxed">
            <strong>Currently FREE.</strong> We&apos;re building the directory
            and offering the first {FREE_LISTING_LIMIT} spots at no cost. Your
            listing will be reviewed by our team and activated within 1–2
            business days.
          </p>
        </div>

        {error && (
          <div className="flex items-start gap-2 bg-red-50 border border-red-200 rounded-xl px-4 py-3 mb-6">
            <AlertTriangle className="w-4 h-4 text-red-500 shrink-0 mt-0.5" />
            <p className="text-sm text-red-700">{error}</p>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Profile photo */}
          <div className="bg-white rounded-xl border border-gray-200 p-5 flex flex-col items-center">
            <h3 className="text-xs font-bold uppercase tracking-widest text-blue-600 mb-4 self-start">
              Profile Photo
            </h3>
            <LawyerPhotoUpload
              currentUrl={form.profile_photo_url}
              name={form.name || "A"}
              onUpload={(url) =>
                setForm((f) => ({ ...f, profile_photo_url: url }))
              }
            />
          </div>

          {/* Personal info */}
          <div className="bg-white rounded-xl border border-gray-200 p-5">
            <h3 className="text-xs font-bold uppercase tracking-widest text-blue-600 mb-4">
              Personal Information
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">
                  Full Name <span className="text-red-500">*</span>
                </label>
                <input
                  name="name"
                  value={form.name}
                  onChange={handleChange}
                  required
                  placeholder="Atty. Juan dela Cruz"
                  className="w-full text-gray-900 placeholder-gray-400 px-3 py-2 text-sm border border-gray-200 rounded-lg outline-none focus:border-blue-400 transition-colors"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">
                  Email <span className="text-red-500">*</span>
                </label>
                <input
                  name="email"
                  type="email"
                  value={form.email}
                  onChange={handleChange}
                  required
                  placeholder="atty@example.com"
                  className="w-full text-gray-900 placeholder-gray-400 px-3 py-2 text-sm border border-gray-200 rounded-lg outline-none focus:border-blue-400 transition-colors"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">
                  Phone
                </label>
                <input
                  name="phone"
                  value={form.phone}
                  onChange={handleChange}
                  placeholder="+63 9XX XXX XXXX"
                  className="w-full text-gray-900 placeholder-gray-400 px-3 py-2 text-sm border border-gray-200 rounded-lg outline-none focus:border-blue-400 transition-colors"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">
                  Law Firm / Office Name
                </label>
                <input
                  name="office_name"
                  value={form.office_name}
                  onChange={handleChange}
                  placeholder="Dela Cruz & Associates"
                  className="w-full text-gray-900 placeholder-gray-400 px-3 py-2 text-sm border border-gray-200 rounded-lg outline-none focus:border-blue-400 transition-colors"
                />
              </div>
            </div>
          </div>

          {/* Location */}
          <div className="bg-white rounded-xl border border-gray-200 p-5">
            <h3 className="text-xs font-bold uppercase tracking-widest text-blue-600 mb-4">
              Location
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">
                  City <span className="text-red-500">*</span>
                </label>
                <select
                  name="city"
                  value={form.city}
                  onChange={handleChange}
                  required
                  className="w-full text-gray-900 placeholder-gray-400 px-3 py-2 text-sm border border-gray-200 rounded-lg outline-none focus:border-blue-400 transition-colors bg-white"
                >
                  <option value="">Select city…</option>
                  {PH_CITIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">
                  Region / Province
                </label>
                <input
                  name="region"
                  value={form.region}
                  onChange={handleChange}
                  placeholder="NCR, Region VII, etc."
                  className="w-full text-gray-900 placeholder-gray-400 px-3 py-2 text-sm border border-gray-200 rounded-lg outline-none focus:border-blue-400 transition-colors"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-gray-700 mb-1">
                  Office Address
                </label>
                <input
                  name="address"
                  value={form.address}
                  onChange={handleChange}
                  placeholder="Unit 12, Pacific Tower, Ayala Ave., Makati City"
                  className="w-full text-gray-900 placeholder-gray-400 px-3 py-2 text-sm border border-gray-200 rounded-lg outline-none focus:border-blue-400 transition-colors"
                />
              </div>
            </div>
          </div>

          {/* Practice areas */}
          <div className="bg-white rounded-xl border border-gray-200 p-5">
            <h3 className="text-xs font-bold uppercase tracking-widest text-blue-600 mb-1">
              Practice Areas <span className="text-red-500">*</span>
            </h3>
            <p className="text-xs text-gray-400 mb-4">Select all that apply</p>
            <div className="flex flex-wrap gap-2">
              {SPECIALIZATIONS.map((spec) => {
                const active = form.specializations.includes(spec);
                return (
                  <button
                    key={spec}
                    type="button"
                    onClick={() => toggleSpec(spec)}
                    className={`px-3 py-1.5 rounded-full text-xs font-medium border transition-all ${
                      active
                        ? "bg-blue-600 text-white border-blue-600"
                        : "bg-white text-gray-600 border-gray-200 hover:border-blue-300"
                    }`}
                  >
                    {active && "✓ "}
                    {spec}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Credentials */}
          <div className="bg-white rounded-xl border border-gray-200 p-5">
            <h3 className="text-xs font-bold uppercase tracking-widest text-blue-600 mb-4">
              Credentials
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">
                  IBP Roll Number
                </label>
                <input
                  name="roll_number"
                  value={form.roll_number}
                  onChange={handleChange}
                  placeholder="e.g., 12345"
                  className="w-full text-gray-900 placeholder-gray-400 px-3 py-2 text-sm border border-gray-200 rounded-lg outline-none focus:border-blue-400 transition-colors"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">
                  IBP Chapter
                </label>
                <input
                  name="ibp_chapter"
                  value={form.ibp_chapter}
                  onChange={handleChange}
                  placeholder="e.g., Makati"
                  className="w-full text-gray-900 placeholder-gray-400 px-3 py-2 text-sm border border-gray-200 rounded-lg outline-none focus:border-blue-400 transition-colors"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">
                  Law School
                </label>
                <input
                  name="law_school"
                  value={form.law_school}
                  onChange={handleChange}
                  placeholder="e.g., UP College of Law"
                  className="w-full text-gray-900 placeholder-gray-400 px-3 py-2 text-sm border border-gray-200 rounded-lg outline-none focus:border-blue-400 transition-colors"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">
                  Years of Experience
                </label>
                <input
                  name="years_experience"
                  type="number"
                  min="0"
                  max="60"
                  value={form.years_experience}
                  onChange={handleChange}
                  placeholder="e.g., 8"
                  className="w-full text-gray-900 placeholder-gray-400 px-3 py-2 text-sm border border-gray-200 rounded-lg outline-none focus:border-blue-400 transition-colors"
                />
              </div>
            </div>
          </div>

          {/* Bio */}
          <div className="bg-white rounded-xl border border-gray-200 p-5">
            <h3 className="text-xs font-bold uppercase tracking-widest text-blue-600 mb-4">
              About / Bio
            </h3>
            <textarea
              name="bio"
              value={form.bio}
              onChange={handleChange}
              rows={4}
              maxLength={800}
              placeholder="Brief description of your practice, background, and approach…"
              className="w-full text-gray-900 placeholder-gray-400 px-3 py-2 text-sm border border-gray-200 rounded-lg outline-none focus:border-blue-400 transition-colors resize-none"
            />
            <p className="text-xs text-gray-400 mt-1 text-right">
              {form.bio.length}/800
            </p>
          </div>

          {/* Links */}
          <div className="bg-white rounded-xl border border-gray-200 p-5">
            <h3 className="text-xs font-bold uppercase tracking-widest text-blue-600 mb-4">
              Online Presence (optional)
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">
                  Website
                </label>
                <input
                  name="website_url"
                  type="url"
                  value={form.website_url}
                  onChange={handleChange}
                  placeholder="https://yourfirm.com"
                  className="w-full text-gray-900 placeholder-gray-400 px-3 py-2 text-sm border border-gray-200 rounded-lg outline-none focus:border-blue-400 transition-colors"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">
                  LinkedIn
                </label>
                <input
                  name="linkedin_url"
                  type="url"
                  value={form.linkedin_url}
                  onChange={handleChange}
                  placeholder="https://linkedin.com/in/yourname"
                  className="w-full text-gray-900 placeholder-gray-400 px-3 py-2 text-sm border border-gray-200 rounded-lg outline-none focus:border-blue-400 transition-colors"
                />
              </div>
            </div>
          </div>

          {/* Submit */}
          <button
            type="submit"
            disabled={loading}
            className="w-full py-3.5 rounded-xl bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            {loading ? "Submitting…" : "Submit for Review — Free"}
          </button>

          <p className="text-xs text-center text-gray-400">
            By submitting, you confirm that you are a licensed attorney and IBP
            member. Your listing will be reviewed within 1–2 business days.
          </p>
        </form>
      </main>
    </div>
  );
}
