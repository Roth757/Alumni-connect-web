import Link from 'next/link';
import { SiteHeader } from '@/components/layout/site-header';

const steps = [
  {
    title: 'Submit your registration',
    description:
      'Complete your profile and accept the Terms and Privacy Policy.',
  },
  {
    title: 'Alumni office review',
    description:
      'Our team verifies graduation records and confirms alumni status.',
  },
  {
    title: 'Access approved',
    description: 'You will receive an email once your account is approved.',
  },
];

export default function VerificationPage() {
  return (
    <main className="min-h-screen bg-gradient-to-br from-[#1e3a5f] via-[#2a4a73] to-[#1e3a5f]">
      <SiteHeader variant="glass" />
      <section className="container mx-auto px-4 pb-16 pt-24">
        <div className="mx-auto max-w-3xl rounded-2xl border border-white/20 bg-white/90 p-8 shadow-xl">
          <h1 className="text-3xl font-semibold text-primary-800">
            Verification in progress
          </h1>
          <p className="mt-2 text-sm text-gray-600">
            Alumni accounts require approval by the AUPP Alumni Office. Most
            requests are processed within 3 business days.
          </p>

          <div className="mt-8 space-y-4">
            {steps.map((step, index) => (
              <div
                key={step.title}
                className="flex gap-4 rounded-xl border border-blue-100 bg-white p-4"
              >
                <div className="flex h-10 w-10 items-center justify-center rounded-full bg-primary-800 text-sm font-semibold text-white">
                  {index + 1}
                </div>
                <div>
                  <h2 className="text-base font-semibold text-primary-800">
                    {step.title}
                  </h2>
                  <p className="mt-1 text-sm text-gray-600">{step.description}</p>
                </div>
              </div>
            ))}
          </div>

          <div className="mt-6 rounded-xl border border-blue-100 bg-blue-50 p-4 text-sm text-gray-700">
            <p className="font-semibold text-primary-800">Helpful tips</p>
            <ul className="mt-2 list-disc space-y-1 pl-5">
              <li>Use your official AUPP email when possible.</li>
              <li>Provide your graduation year and program.</li>
              <li>
                If you need faster approval, contact{' '}
                <span className="font-semibold">alumni@aupp.edu.kh</span>.
              </li>
            </ul>
          </div>

          <div className="mt-6 text-sm text-gray-600">
            Ready once you are approved?{' '}
            <Link href="/login" className="text-primary-800 hover:underline">
              Sign in here
            </Link>
            .
          </div>
        </div>
      </section>
    </main>
  );
}
