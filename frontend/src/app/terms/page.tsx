import { SiteHeader } from '@/components/layout/site-header';

export default function TermsPage() {
  return (
    <main className="min-h-screen bg-gray-50">
      <SiteHeader />
      <section className="container mx-auto px-4 pb-16 pt-24">
        <div className="mx-auto max-w-3xl rounded-2xl border border-gray-200 bg-white p-8 shadow-sm">
          <h1 className="text-3xl font-semibold text-primary-800">
            Terms of Service
          </h1>
          <p className="mt-2 text-sm text-gray-600">
            Effective date: March 2025
          </p>

          <div className="mt-6 space-y-6 text-sm text-gray-700">
            <section>
              <h2 className="text-lg font-semibold text-primary-800">
                Account eligibility
              </h2>
              <p className="mt-2">
                Alumni Connect is intended for AUPP alumni, current students,
                and invited partners. Accounts require verification by the
                Alumni Office before full access is granted.
              </p>
            </section>

            <section>
              <h2 className="text-lg font-semibold text-primary-800">
                Community conduct
              </h2>
              <p className="mt-2">
                Be respectful and professional. Harassment, spam, and misuse of
                contact information are not permitted. The Alumni Office may
                suspend accounts that violate these expectations.
              </p>
            </section>

            <section>
              <h2 className="text-lg font-semibold text-primary-800">
                Content ownership
              </h2>
              <p className="mt-2">
                You retain ownership of content you post, but grant AUPP
                permission to display it within the Alumni Connect network.
              </p>
            </section>

            <section>
              <h2 className="text-lg font-semibold text-primary-800">
                Service updates
              </h2>
              <p className="mt-2">
                We may update features or these terms to keep the platform
                secure and effective. Continued use means you agree to the
                latest terms.
              </p>
            </section>

            <section>
              <h2 className="text-lg font-semibold text-primary-800">
                Contact us
              </h2>
              <p className="mt-2">
                For questions about these terms, contact the AUPP Alumni Office
                at alumni@aupp.edu.kh.
              </p>
            </section>
          </div>
        </div>
      </section>
    </main>
  );
}
