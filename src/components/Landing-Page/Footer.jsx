const footerLinks = [
  {
    title: "About",
    links: ["Our Story", "Careers", "Press"],
  },
  {
    title: "Contact",
    links: ["Support", "Help Center", "Partnerships"],
  },
  {
    title: "Privacy",
    links: ["Privacy Policy", "Cookies", "Data Use", "Security"],
  },
  {
    title: "Terms",
    links: ["Service Terms", "Host Agreement", "Guidelines"],
  },
];

const Footer = () => {
  return (
    <footer className="bg-[#223D66] text-white w-full shrink-0">
      <div className="max-w-7xl mx-auto px-5 sm:px-8 lg:px-12 py-8 sm:py-10">
        {/* Top Section: Brand + Navigation Grid */}
        <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-8 lg:gap-12">
          {/* Brand Section */}
          <div className="w-full lg:w-64 lg:shrink-0">
            <div className="flex items-center gap-3">
              <img
                src="/box-stroke-rounded.svg"
                alt="SpareSpace logo"
                className="w-10 h-10 rounded-xl p-2 bg-[#2B7FFF] shrink-0"
              />
              <h2 className="text-xl sm:text-2xl font-bold tracking-tight">
                SpareSpace
              </h2>
            </div>

            <p className="text-[#9CA3AF] text-sm mt-4 leading-relaxed max-w-sm">
              The neighborhood marketplace for sharing storage space.
            </p>

            <div className="flex items-center gap-3 mt-5">
              <div className="w-9 h-9 rounded-full bg-[#3A5277] shrink-0" />
              <div className="w-9 h-9 rounded-full bg-[#3A5277] shrink-0" />
              <div className="w-9 h-9 rounded-full bg-[#3A5277] shrink-0" />
              <div className="w-9 h-9 rounded-full bg-[#3A5277] shrink-0" />
            </div>
          </div>

          {/* Navigation Columns: 1 col (<360px), 2x2 grid (mobile/tablet), 4 cols (desktop) */}
          <div className="grid grid-cols-1 min-[360px]:grid-cols-2 md:grid-cols-4 gap-x-6 sm:gap-x-8 gap-y-8 flex-1 min-w-0 lg:justify-items-end">
            {footerLinks.map((section) => (
              <div
                key={section.title}
                className="flex flex-col gap-2.5 sm:gap-3 min-w-0 w-full lg:w-auto"
              >
                <h3 className="font-semibold text-base sm:text-lg text-white leading-snug">
                  {section.title}
                </h3>

                <ul className="flex flex-col gap-2">
                  {section.links.map((link) => (
                    <li key={link} className="min-w-0">
                      <span className="text-[#9CA3AF] text-sm leading-relaxed hover:text-white transition-colors cursor-pointer inline-block py-0.5 break-words">
                        {link}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>

        {/* Bottom Copyright & Tagline */}
        <div className="border-t border-[#39567F] mt-8 sm:mt-10 pt-5 sm:pt-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-[#9CA3AF] text-xs sm:text-sm">
          <span>© 2025 SpareSpace, Inc. All rights reserved.</span>
          <span>Made for neighbors, by neighbors.</span>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
