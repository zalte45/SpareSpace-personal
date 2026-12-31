import React, { useLayoutEffect, useRef } from 'react';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

// Register ScrollTrigger plugin with GSAP
gsap.registerPlugin(ScrollTrigger);

const SearchBar = () => {
    const containerRef = useRef(null);

    useLayoutEffect(() => {
        // Create GSAP context for proper cleanup of ScrollTrigger animations
        const ctx = gsap.context(() => {
            gsap.from(containerRef.current, {
                opacity: 0,
                y: 60,
                duration: 1.0,
                ease: 'power3.out',
                scrollTrigger: {
                    trigger: containerRef.current,
                    start: 'top 90%', // Triggers when the top of the element hits 90% viewport height
                    toggleActions: 'play none none none', // Play once, no repeats
                }
            });
        });

        return () => ctx.revert();
    }, []);

    return (
        <div ref={containerRef} className='flex items-center justify-center px-4 sm:px-8'>
            <div className='w-full max-w-5xl bg-white flex flex-col md:flex-row items-stretch md:items-end justify-center gap-3 md:gap-4 shadow-2xl rounded-2xl p-4 sm:p-6'>
                <div className='w-full md:flex-1 text-sm'>
                    <div className='font-semibold text-gray-800'>City or Zip Code</div>
                    <input className='w-full h-12 rounded-xl border border-[#EAEAED] px-3.5 mt-1.5 outline-none focus:border-[#2B7FFF]' type="text" placeholder='e.g. 411038, Pune' />
                </div>
                <div className='w-full md:w-56 text-sm'>
                    <div className='font-semibold text-gray-800'>Storage Type</div>
                    <input className='w-full h-12 border border-[#EAEAED] rounded-xl px-3.5 mt-1.5 outline-none focus:border-[#2B7FFF]' type="text" placeholder='Any Type' />
                </div>
                <div className='w-full md:w-40 text-sm'>
                    <button id="landingSearchBtn" className='cursor-pointer gap-2 flex flex-row items-center justify-center w-full min-h-[48px] bg-[#2B7FFF] py-3 rounded-2xl text-white font-semibold hover:scale-105 transition-transform'>
                        <lord-icon
                            src="https://cdn.lordicon.com/wjyqkiew.json"
                            trigger="hover"
                            target="#landingSearchBtn"
                            colors="primary:#ffffff,secondary:#ffffff"
                            style={{ width: "22px", height: "22px" }}>
                        </lord-icon>
                        <span>
                            Search
                        </span>
                    </button>
                </div>
            </div>
        </div>
    );
}

export default SearchBar;
