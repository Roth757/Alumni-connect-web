import { SiteHeader } from '@/components/layout/site-header';

export default function PrivacyPage() {
  return (
    <main className="min-h-screen bg-gray-50">
      <SiteHeader />
      <section className="container mx-auto px-4 pb-16 pt-24">
        <div className="mx-auto max-w-3xl rounded-2xl border border-gray-200 bg-white p-8 shadow-sm">
          <h1 className="text-3xl font-semibold text-primary-800">
            Privacy Policy
          </h1>
          <p className="mt-2 text-sm text-gray-600">
            Effective date: March 2025
          </p>

          <div className="mt-6 space-y-6 text-sm text-gray-700">
            <section>
              <h2 className="text-lg font-semibold text-primary-800">
                Information we collect
              </h2>
              <p className="mt-2">
                We collect information you provide when you create an account,
                such as your name, email, graduation year, program, and contact
                preferences. We may also collect usage data to improve the
                platform experience.
              </p>
            </section>

            <section>
              <h2 className="text-lg font-semibold text-primary-800">
                How we use your information
              </h2>
              <p className="mt-2">
                Your information is used to verify alumni status, personalize
                your profile, and enable alumni networking, events, and career
                opportunities. We use your notification preferences to decide
                how we contact you.
              </p>
            </section>

            <section>
              <h2 className="text-lg font-semibold text-primary-800">
                Sharing and visibility
              </h2>
              <p className="mt-2">
                You control directory visibility and contact sharing in your
                settings. We do not sell your data. We only share information
                with trusted university partners when required to deliver
                services you request.
              </p>
            </section>

            <section>
              <h2 className="text-lg font-semibold text-primary-800">
                Data retention
              </h2>
              <p className="mt-2">
                We retain your account data while your profile remains active.
                You may request deletion by contacting the alumni office.
              </p>
            </section>

            <section>
              <h2 className="text-lg font-semibold text-primary-800">
                Contact us
              </h2>
              <p className="mt-2">
                Questions about this policy can be sent to the AUPP Alumni
                Office at alumni@aupp.edu.kh.
              </p>
            </section>
          </div>
        </div>
      </section>
    </main>
  );
}
