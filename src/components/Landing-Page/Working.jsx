import React, { useLayoutEffect, useRef } from 'react';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

// Register ScrollTrigger plugin with GSAP
gsap.registerPlugin(ScrollTrigger);

const Working = () => {
  const stepsRef = useRef(null);
  const popularRef = useRef(null);
  const splitSectionRef = useRef(null);

  useLayoutEffect(() => {
    // Create GSAP context for scoped animation and proper cleanup
    const ctx = gsap.context(() => {
      // 1. Steps cards entrance animation (staggered fade up)
      if (stepsRef.current) {
        gsap.from(stepsRef.current.children, {
          opacity: 0,
          y: 55,
          stagger: 0.15,
          duration: 0.8,
          ease: 'power3.out',
          scrollTrigger: {
            trigger: stepsRef.current,
            start: 'top 85%',
            toggleActions: 'play none none none',
          }
        });
      }

      // 2. Popular storage types tags entrance animation
      if (popularRef.current) {
        gsap.from(popularRef.current.children, {
          opacity: 0,
          y: 30,
          stagger: 0.1,
          duration: 0.8,
          ease: 'power2.out',
          scrollTrigger: {
            trigger: popularRef.current,
            start: 'top 85%',
            toggleActions: 'play none none none',
          }
        });
      }

      // 3. For Renters (Left, x: -80) & For Hosts (Right, x: 80) alternating ScrollTrigger animation
      if (splitSectionRef.current) {
        const splitChildren = splitSectionRef.current.children;
        if (splitChildren.length >= 2) {
          // Left card: For Renters
          gsap.from(splitChildren[0], {
            opacity: 0,
            x: -80,
            duration: 1.0,
            ease: 'power3.out',
            scrollTrigger: {
              trigger: splitSectionRef.current,
              start: 'top 85%',
              toggleActions: 'play none none none',
            }
          });

          // Right card: For Hosts
          gsap.from(splitChildren[1], {
            opacity: 0,
            x: 80,
            duration: 1.0,
            ease: 'power3.out',
            scrollTrigger: {
              trigger: splitSectionRef.current,
              start: 'top 85%',
              toggleActions: 'play none none none',
            }
          });
        }
      }

      // 4. Feature Cards GSAP hover animation
      const featureCards = gsap.utils.toArray('.feature-card');
      featureCards.forEach((card) => {
        card.addEventListener('mouseenter', () => {
          gsap.to(card, {
            y: -8,
            boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 10px 10px -5px rgba(0, 0, 0, 0.04)', // shadow-xl
            duration: 0.3,
            ease: 'power2.out',
            overwrite: 'auto'
          });
        });
        card.addEventListener('mouseleave', () => {
          gsap.to(card, {
            y: 0,
            boxShadow: '0 10px 15px -3px rgba(0, 0, 0, 0.1), 0 4px 6px -4px rgba(0, 0, 0, 0.05)', // shadow-lg / reset
            duration: 0.3,
            ease: 'power2.out',
            overwrite: 'auto'
          });
        });
      });
    });

    return () => ctx.revert();
  }, []);

  return (
    <div className='w-full flex flex-col items-center py-12 sm:py-16 px-4 sm:px-8 gap-8 max-w-7xl mx-auto'>
      <div className='text-center space-y-2'>
        <div className='text-[#2B7FFF] font-semibold text-sm sm:text-base'>How it Works</div>
        <div className='text-2xl sm:text-4xl font-bold'>Storage in three simple steps</div>
      </div>
      
      {/* 3 Steps Cards */}
      <div ref={stepsRef} className='grid grid-cols-1 md:grid-cols-3 gap-6 lg:gap-10 w-full'>
        <div className='feature-card host-container1 min-h-[210px] w-full flex flex-col shadow-lg rounded-2xl p-6 gap-4 bg-white'>
          <div className='flex flex-row justify-between pt-2 items-center'>
            <span className='bg-[#2B7FFF] text-white font-bold rounded-full px-4 py-2'>
              1
            </span>
            <span className='bg-[#F4F4F5] px-2 py-2 rounded-xl flex item'>
              <lord-icon
                src="https://cdn.lordicon.com/wjyqkiew.json"
                trigger="loop-on-hover"
                target=".host-container1"
                colors="primary:#2b7fff,secondary:#2b7fff"
                style={{ width: "25px", height: "25px" }}>
              </lord-icon>
            </span>
          </div>
          <div className='flex flex-col gap-4  pt-3'>
            <span className='text-xl font-semibold'>Find a Space</span>
            <span className='text-[#71717B]'>Browse hundreds of local storage options near you.</span>
          </div>
        </div>
        <div className='feature-card host-container2 min-h-[210px] w-full flex flex-col shadow-lg rounded-2xl p-6 gap-4 bg-white'>
          <div className='flex flex-row justify-between pt-2 items-center'>
            <span className='bg-[#2B7FFF] text-white font-bold rounded-full px-4 py-2'>
              2
            </span>
            <span className='bg-[#F4F4F5] px-2 py-2 rounded-xl flex item'>
              <lord-icon
                src="https://cdn.lordicon.com/apbwvyeg.json"
                trigger="loop-on-hover"
                target=".host-container2"
                colors="primary:#2b7fff,secondary:#2b7fff"
                style={{ width: "25px", height: "25px" }}>
              </lord-icon>
            </span>
          </div>
          <div className='flex flex-col gap-4  pt-3'>
            <span className='text-xl font-semibold'>Book Securely</span>
            <span className='text-[#71717B]'>Reserve your space with secure payments and verified hosts.</span>
          </div>
        </div>
        <div className='feature-card host-container min-h-[210px] w-full flex flex-col shadow-lg rounded-2xl p-6 gap-4 bg-white' >
          <div className=' flex flex-row justify-between pt-2 items-center' >
            <span className='bg-[#2B7FFF] text-white font-bold rounded-full px-4 py-2'>
              3
            </span>
            <span className='bg-[#F4F4F5] px-2 py-2 rounded-xl flex item'>
              <lord-icon
                src="https://cdn.lordicon.com/byupthur.json"
                trigger="loop-on-hover"
                target=".host-container"
                colors="primary:#2b7fff,secondary:#2b7fff"
                style={{ width: "25px", height: "25px" }}>
              </lord-icon>
            </span>
          </div>
          <div className='flex flex-col gap-4  pt-3'>
            <span className='text-xl font-semibold'>Store Your Belongings</span>
            <span className='text-[#71717B]'>Move in on your chosen date and enjoy flexible storage.</span>
          </div>
        </div>
      </div>

      {/* Popular Storage Types Section */}
      <div className='w-full'>
        <div className='text-2xl sm:text-4xl font-bold'>Popular Storage Types</div>
        <div ref={popularRef} className='flex flex-wrap items-center gap-3 sm:gap-4 pt-4' >
          <div className='host-container4 flex flex-row gap-2 justify-center  bg-[#F4F4F5] rounded-4xl py-1 px-6 items-center'>
            <span className='flex items-center'>
              <lord-icon
                src="https://cdn.lordicon.com/njpauqoc.json"
                trigger="loop-on-hover"
                target=".host-container4"
                colors="primary:#2b7fff,secondary:#2b7fff"
                style={{ width: "20px", height: "20px" }}>
              </lord-icon>
            </span>
            <span className='font-semibold text-[#2B7FFF]'>
              Garage
            </span>
          </div>
          <div className='host-container4 flex flex-row gap-2 justify-center  bg-[#F4F4F5] rounded-4xl py-1 px-6 items-center'>
            <span className='flex items-center'>
              <lord-icon
                src="https://cdn.lordicon.com/skpqewwt.json"
                trigger="loop-on-hover"
                target=".host-container4"
                colors="primary:#2b7fff,secondary:#2b7fff"
                style={{ width: "20px", height: "20px" }}>
              </lord-icon>
            </span>
            <span className='font-semibold text-[#2B7FFF]'>
              Spare Room
            </span>
          </div>
          <div className='host-container4 flex flex-row gap-2 justify-center  bg-[#F4F4F5] rounded-4xl py-1 px-6 items-center'>
            <span className='flex items-center'>
              <lord-icon
                src="https://cdn.lordicon.com/jeuxydnh.json"
                trigger="loop-on-hover"
                target=".host-container4"
                colors="primary:#2b7fff,secondary:#2b7fff"
                style={{ width: "20px", height: "20px" }}>
              </lord-icon>
            </span>
            <span className='font-semibold text-[#2B7FFF]'>
              Basement
            </span>
          </div>
          <div className='host-container4 flex flex-row gap-2 justify-center  bg-[#F4F4F5] rounded-4xl py-1 px-6 items-center'>
            <span className='flex items-center'>
              <lord-icon
                src="https://cdn.lordicon.com/rezibkiy.json"
                trigger="loop-on-hover"
                target=".host-container4"
                colors="primary:#2b7fff,secondary:#2b7fff"
                style={{ width: "20px", height: "20px" }}>
              </lord-icon>
            </span>
            <span className='font-semibold text-[#2B7FFF]'>
              Attic
            </span>
          </div>
          <div className='host-container4 flex flex-row gap-2 justify-center  bg-[#F4F4F5] rounded-4xl py-1 px-6 items-center'>
            <span className='flex items-center'>
              <img src="./parking.svg" alt="" />
            </span>
            <span className='font-semibold text-[#2B7FFF]'>
              Attic
            </span>
          </div>
        </div>
      </div>

      {/* For Renters / For Hosts Alternating Section */}
      <div ref={splitSectionRef} className='grid grid-cols-1 md:grid-cols-2 gap-6 lg:gap-10 w-full'>
        {/* Left card: For Renters */}
        <div className='feature-card min-h-[280px] w-full shadow-xl rounded-2xl flex flex-col justify-evenly p-6 gap-4 bg-white'>
          <div className='flex flex-row items-center gap-2'>
            <div className='flex items-center bg-[#F4F4F5] rounded-lg px-1 py-1'>
              <lord-icon
                src="https://cdn.lordicon.com/spzqjmbt.json"
                trigger="hover"
                colors="primary:#2b7fff"
                style={{ width: "35px", height: "35px" }}>
              </lord-icon>
            </div>
            <div className='font-bold text-2xl'>For Renters</div>
          </div>

          <div className='flex flex-row items-center gap-2 pl-5'>
            <span>
              <img src="./checkmark.svg" alt="" />
            </span>
            <span className='flex flex-col'>
              <span className='font-semibold'>
                Affordable
              </span>
              <span className='text-[#71717B]'>
                Pay a fraction of traditional storage unit prices.
              </span>
            </span>
          </div>

          <div className='flex flex-row items-center gap-2 pl-5'>
            <span>
              <img src="./checkmark.svg" alt="" />
            </span>
            <span className='flex flex-col'>
              <span className='font-semibold'>
                Local
              </span>
              <span className='text-[#71717B]'>
                Find storage just minutes from your front door.
              </span>
            </span>
          </div>

          <div className='flex flex-row items-center gap-2 pl-5'>
            <span>
              <img src="./checkmark.svg" alt="" />
            </span>
            <span className='flex flex-col'>
              <span className='font-semibold'>
                Secure
              </span>
              <span className='text-[#71717B]'>
                Verified hosts and protected payments on every booking.
              </span>
            </span>
          </div>
        </div>

        {/* Right card: For Hosts */}
        <div className='feature-card min-h-[280px] w-full shadow-xl rounded-2xl flex flex-col justify-evenly p-6 gap-4 bg-white'>
          <div className='flex flex-row items-center gap-2'>
            <div className='flex items-center bg-[#F4F4F5] rounded-lg px-1 py-1'>
              <lord-icon
                src="https://cdn.lordicon.com/ewtxwele.json"
                trigger="hover"
                colors="primary:#2b7fff"
                style={{ width: "35px", height: "35px" }}>
              </lord-icon>
            </div>
            <div className='font-bold text-2xl'>For Hosts</div>
          </div>

          <div className='flex flex-row items-center gap-2 pl-5'>
            <span>
              <img src="./checkmark.svg" alt="" />
            </span>
            <span className='flex flex-col'>
              <span className='font-semibold'>
                Earn Extra Income
              </span>
              <span className='text-[#71717B]'>
                Make money from space you already have.
              </span>
            </span>
          </div>

          <div className='flex flex-row items-center gap-2 pl-5'>
            <span>
              <img src="./checkmark.svg" alt="" />
            </span>
            <span className='flex flex-col'>
              <span className='font-semibold'>
                Flexible Availability
              </span>
              <span className='text-[#71717B]'>
                List your space on your own schedule and terms.
              </span>
            </span>
          </div>

          <div className='flex flex-row items-center gap-2 pl-5'>
            <span>
              <img src="./checkmark.svg" alt="" />
            </span>
            <span className='flex flex-col'>
              <span className='font-semibold'>
                Easy Management
              </span>
              <span className='text-[#71717B]'>
                Manage bookings and payouts from one dashboard.
              </span>
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

export default Working;
