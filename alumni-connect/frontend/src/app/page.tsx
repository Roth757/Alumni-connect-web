import Link from 'next/link';
import Image from 'next/image';
import { Button } from '@/components/ui/button';
import {
  Users,
  Briefcase,
  Calendar,
  ArrowRight,
  Building2,
  Globe,
  Award,
} from 'lucide-react';

export default function Home() {
  return (
    <main className="flex min-h-screen flex-col">
      {/* Header */}
      <header className="fixed top-0 z-50 w-full border-b bg-white shadow-sm">
        <div className="container mx-auto flex h-16 items-center justify-between px-4">
          <Link href="/" className="flex items-center gap-3">
            <Image
              src="/images/aupp-logo.svg"
              alt="AUPP Logo"
              width={44}
              height={44}
              className="h-11 w-11"
            />
            <div className="flex flex-col">
              <span className="text-sm font-semibold leading-tight text-[#1e3a5f]">
                Alumni Connect
              </span>
              <span className="text-xs text-gray-500">AUPP</span>
            </div>
          </Link>
          <nav className="flex items-center gap-4">
            <Link href="/login">
              <Button variant="ghost" className="text-[#1e3a5f] hover:bg-blue-50">
                Login
              </Button>
            </Link>
            <Link href="/register">
              <Button className="bg-[#1e3a5f] hover:bg-[#152a45]">
                Get Started
              </Button>
            </Link>
          </nav>
        </div>
      </header>

      {/* Hero Section */}
      <section className="flex flex-1 flex-col items-center justify-center bg-gradient-to-br from-[#1e3a5f] via-[#2a4a73] to-[#1e3a5f] px-4 pb-20 pt-32">
        <div className="max-w-4xl text-center">
          {/* AUPP Logo */}
          <div className="mb-8 flex justify-center">
            <Image
              src="/images/aupp-logo.svg"
              alt="American University of Phnom Penh"
              width={120}
              height={120}
              className="h-28 w-28 rounded-full bg-white p-2 shadow-lg sm:h-32 sm:w-32"
            />
          </div>
          <div className="mb-6 inline-flex items-center gap-2 rounded-full bg-white/10 px-4 py-2 text-sm text-blue-100">
            <Award className="h-4 w-4" />
            <span>American University of Phnom Penh Official Network</span>
          </div>
          <h1 className="mb-6 text-4xl font-bold tracking-tight text-white sm:text-5xl lg:text-6xl">
            Connect with AUPP Alumni
          </h1>
          <p className="mb-4 text-lg italic text-[#c41e3a]">
            Study Locally. Live Globally.
          </p>
          <p className="mb-10 text-lg text-blue-100 sm:text-xl">
            Join the official alumni network of American University of Phnom
            Penh. Build meaningful connections, discover career opportunities,
            and stay engaged with your university community.
          </p>
          <div className="flex flex-col justify-center gap-4 sm:flex-row">
            <Link href="/register">
              <Button
                size="lg"
                className="w-full bg-white text-[#1e3a5f] hover:bg-blue-50 sm:w-auto"
              >
                Join the Network
                <ArrowRight className="ml-2 h-4 w-4" />
              </Button>
            </Link>
            <Link href="/directory">
              <Button
                variant="outline"
                size="lg"
                className="w-full border-white text-white hover:bg-white/10 sm:w-auto"
              >
                Browse Directory
              </Button>
            </Link>
          </div>
        </div>

        {/* Stats */}
        <div className="mt-16 grid grid-cols-2 gap-8 md:grid-cols-4">
          <div className="text-center">
            <div className="text-3xl font-bold text-white">5,000+</div>
            <div className="text-sm text-blue-200">Alumni Members</div>
          </div>
          <div className="text-center">
            <div className="text-3xl font-bold text-white">500+</div>
            <div className="text-sm text-blue-200">Companies</div>
          </div>
          <div className="text-center">
            <div className="text-3xl font-bold text-white">50+</div>
            <div className="text-sm text-blue-200">Countries</div>
          </div>
          <div className="text-center">
            <div className="text-3xl font-bold text-white">100+</div>
            <div className="text-sm text-blue-200">Events/Year</div>
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section className="bg-white py-20">
        <div className="container mx-auto px-4">
          <div className="mb-4 text-center">
            <span className="inline-block rounded-full bg-blue-100 px-4 py-1 text-sm font-medium text-[#1e3a5f]">
              Features
            </span>
          </div>
          <h2 className="mb-4 text-center text-3xl font-bold text-[#1e3a5f]">
            Why Join Alumni Connect?
          </h2>
          <p className="mx-auto mb-12 max-w-2xl text-center text-gray-600">
            Discover all the benefits of being part of the AUPP alumni network
          </p>
          <div className="grid gap-8 md:grid-cols-3">
            <div className="rounded-xl border border-gray-200 bg-white p-8 shadow-sm transition-shadow hover:shadow-md">
              <div className="mb-4 inline-flex h-12 w-12 items-center justify-center rounded-lg bg-blue-100">
                <Users className="h-6 w-6 text-[#1e3a5f]" />
              </div>
              <h3 className="mb-3 text-xl font-semibold text-[#1e3a5f]">
                Professional Network
              </h3>
              <p className="text-gray-600">
                Connect with fellow alumni across industries and locations.
                Expand your professional network and find mentors in your field.
              </p>
            </div>
            <div className="rounded-xl border border-gray-200 bg-white p-8 shadow-sm transition-shadow hover:shadow-md">
              <div className="mb-4 inline-flex h-12 w-12 items-center justify-center rounded-lg bg-blue-100">
                <Briefcase className="h-6 w-6 text-[#1e3a5f]" />
              </div>
              <h3 className="mb-3 text-xl font-semibold text-[#1e3a5f]">
                Career Opportunities
              </h3>
              <p className="text-gray-600">
                Discover exclusive job postings, mentorship programs, and
                collaboration opportunities from the AUPP community.
              </p>
            </div>
            <div className="rounded-xl border border-gray-200 bg-white p-8 shadow-sm transition-shadow hover:shadow-md">
              <div className="mb-4 inline-flex h-12 w-12 items-center justify-center rounded-lg bg-blue-100">
                <Calendar className="h-6 w-6 text-[#1e3a5f]" />
              </div>
              <h3 className="mb-3 text-xl font-semibold text-[#1e3a5f]">
                Events & Reunions
              </h3>
              <p className="text-gray-600">
                Stay updated on alumni events, reunions, and professional
                development workshops throughout the year.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* About Section */}
      <section className="bg-gray-50 py-20">
        <div className="container mx-auto px-4">
          <div className="grid items-center gap-12 md:grid-cols-2">
            <div>
              <span className="inline-block rounded-full bg-blue-100 px-4 py-1 text-sm font-medium text-[#1e3a5f]">
                About AUPP
              </span>
              <h2 className="mb-6 mt-4 text-3xl font-bold text-[#1e3a5f]">
                Building Future Leaders
              </h2>
              <p className="mb-6 text-gray-600">
                The American University of Phnom Penh has been committed to
                providing world-class education and fostering a community of
                innovative leaders. Our alumni network continues this mission by
                connecting graduates worldwide.
              </p>
              <div className="space-y-4">
                <div className="flex items-start gap-3">
                  <div className="flex h-8 w-8 items-center justify-center rounded-full bg-[#1e3a5f]">
                    <Building2 className="h-4 w-4 text-white" />
                  </div>
                  <div>
                    <h4 className="font-semibold text-[#1e3a5f]">
                      Industry Connections
                    </h4>
                    <p className="text-sm text-gray-600">
                      Partner with leading companies and organizations
                    </p>
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <div className="flex h-8 w-8 items-center justify-center rounded-full bg-[#1e3a5f]">
                    <Globe className="h-4 w-4 text-white" />
                  </div>
                  <div>
                    <h4 className="font-semibold text-[#1e3a5f]">
                      Global Reach
                    </h4>
                    <p className="text-sm text-gray-600">
                      Alumni in over 50 countries worldwide
                    </p>
                  </div>
                </div>
              </div>
            </div>
            <div className="relative">
              <div className="aspect-video rounded-2xl bg-gradient-to-br from-[#1e3a5f] to-[#2a4a73] p-8">
                <div className="flex h-full flex-col items-center justify-center text-center text-white">
                  <Image
                    src="/images/aupp-logo.svg"
                    alt="AUPP"
                    width={80}
                    height={80}
                    className="mb-4 h-20 w-20 rounded-full bg-white p-1"
                  />
                  <h3 className="text-2xl font-bold">AUPP Alumni Network</h3>
                  <p className="mt-2 text-blue-100">Est. 2013</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="bg-[#1e3a5f] py-16">
        <div className="container mx-auto px-4 text-center">
          <h2 className="mb-4 text-3xl font-bold text-white">
            Ready to Connect?
          </h2>
          <p className="mx-auto mb-8 max-w-2xl text-blue-100">
            Join thousands of AUPP alumni who are already part of our growing
            network. Start building meaningful connections today.
          </p>
          <Link href="/register">
            <Button
              size="lg"
              className="bg-white text-[#1e3a5f] hover:bg-blue-50"
            >
              Join Alumni Connect
              <ArrowRight className="ml-2 h-4 w-4" />
            </Button>
          </Link>
        </div>
      </section>

      {/* Footer */}
      <footer className="bg-[#0f1f33] py-12 text-white">
        <div className="container mx-auto px-4">
          <div className="grid gap-8 md:grid-cols-4">
            <div>
              <div className="mb-4 flex items-center gap-3">
                <Image
                  src="/images/aupp-logo.svg"
                  alt="AUPP Logo"
                  width={44}
                  height={44}
                  className="h-11 w-11 rounded-full bg-white p-0.5"
                />
                <div className="flex flex-col">
                  <span className="font-bold">Alumni Connect</span>
                  <span className="text-xs text-blue-300">AUPP</span>
                </div>
              </div>
              <p className="text-sm text-blue-200">
                The official alumni network of American University of Phnom Penh
              </p>
            </div>
            <div>
              <h4 className="mb-4 font-semibold">Quick Links</h4>
              <ul className="space-y-2 text-sm text-blue-200">
                <li>
                  <Link href="/directory" className="hover:text-white">
                    Alumni Directory
                  </Link>
                </li>
                <li>
                  <Link href="/events" className="hover:text-white">
                    Events
                  </Link>
                </li>
                <li>
                  <Link href="/jobs" className="hover:text-white">
                    Job Board
                  </Link>
                </li>
              </ul>
            </div>
            <div>
              <h4 className="mb-4 font-semibold">Resources</h4>
              <ul className="space-y-2 text-sm text-blue-200">
                <li>
                  <Link href="/about" className="hover:text-white">
                    About AUPP
                  </Link>
                </li>
                <li>
                  <Link href="/contact" className="hover:text-white">
                    Contact Us
                  </Link>
                </li>
                <li>
                  <Link href="/faq" className="hover:text-white">
                    FAQ
                  </Link>
                </li>
              </ul>
            </div>
            <div>
              <h4 className="mb-4 font-semibold">Legal</h4>
              <ul className="space-y-2 text-sm text-blue-200">
                <li>
                  <Link href="/privacy" className="hover:text-white">
                    Privacy Policy
                  </Link>
                </li>
                <li>
                  <Link href="/terms" className="hover:text-white">
                    Terms of Service
                  </Link>
                </li>
              </ul>
            </div>
          </div>
          <div className="mt-8 border-t border-blue-800 pt-8 text-center text-sm text-blue-300">
            &copy; {new Date().getFullYear()} American University of Phnom Penh.
            All rights reserved.
          </div>
        </div>
      </footer>
    </main>
  );
}
