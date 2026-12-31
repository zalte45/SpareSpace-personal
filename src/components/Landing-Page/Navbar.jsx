import React, { useLayoutEffect, useRef } from 'react';
import CardNav from './CardNav';
import { gsap } from 'gsap';
import { useDispatch } from "react-redux";
import { useSelector } from "react-redux";
import { setIsLoggedIn, logout } from '../../redux/features/User/user';
import { clearLogin } from '../../redux/features/Login/loginSlice';
import { Link } from 'react-router-dom';
import { useNavigate } from 'react-router-dom';


const Navbar = () => {
    const dispatch = useDispatch()
    const isLoggedIn = useSelector((state) => state.user.isLoggedIn)
    const navigate = useNavigate()
    const navbarRef = useRef(null);


    useLayoutEffect(() => {
        // Create GSAP context for proper scoping and cleanup on unmount
        const ctx = gsap.context(() => {
            gsap.from(navbarRef.current, {
                opacity: 0,
                y: -40,
                duration: 0.8,
                ease: 'power3.out'
            });
        });
        return () => ctx.revert();
    }, []);

    const items = [
        {
            label: "Browse Spaces",
            bgColor: "#2B7FFF",
            textColor: "#fff",
            links: [
                { label: "Nearby Storage", href: "#", ariaLabel: "Browse Nearby Storage" },
                { label: "Garages", href: "#", ariaLabel: "Browse Garages" },
                { label: "Warehouses", href: "#", ariaLabel: "Browse Warehouses" },
                { label: "Parking Spaces", href: "#", ariaLabel: "Browse Parking Spaces" }
            ]
        },
        {
            label: "Become a Host",
            bgColor: "#F4F4F5",
            textColor: "#111827",
            links: [
                { label: "List Your Space", href: "#", ariaLabel: "List Your Space" },
                { label: "Host Guide", href: "#", ariaLabel: "Host Guide" },
                { label: "Estimated Earnings", href: "#", ariaLabel: "Estimated Earnings" }
            ]
        },
        {
            label: "Support",
            bgColor: "#111827",
            textColor: "#fff",
            links: [
                { label: "FAQ", href: "#", ariaLabel: "FAQ" },
                { label: "Contact Us", href: "#", ariaLabel: "Contact Us" },
                { label: "Help Center", href: "#", ariaLabel: "Help Center" }
            ]
        }
    ];

    return (
        <>
            <nav
                ref={navbarRef}
                className='sticky top-0 z-50 backdrop-blur-3xl h-16 w-full border-b border-[#EAEAED] px-4 sm:px-6 lg:px-10 flex flex-row justify-between lg:justify-evenly items-center gap-3'
            >
                {/* ─── Logo */}
                <div className='flex flex-row items-center gap-2 sm:gap-3 text-base sm:text-lg font-bold min-w-0'>
                    <img src="/box-stroke-rounded.svg" alt="SpareSpace logo" className='w-9 sm:w-10 rounded-xl p-2 bg-[#2B7FFF] shrink-0' />
                    <span className='text-[#2B7FFF] truncate'>SpareSpace</span>
                </div>

                {/* ─── Nav links */}
                <div className='hidden md:flex flex-row items-center gap-6 text-[#71717B]'>
                    <CardNav
                        items={items}
                        ease="power3.out"
                    />
                </div>

                {/* ─── CTA buttons */}
                <div className='flex flex-row gap-2 sm:gap-4 font-semibold shrink-0'>
                    <button
                        onClick={() => navigate('/spaces')}
                        className='cursor-pointer px-4 sm:px-5 min-h-[40px] bg-[#2B7FFF] py-2 rounded-full text-sm sm:text-base text-white hover:scale-105 transition-transform whitespace-nowrap'>Get Started</button>

                </div>
            </nav>
        </>
    );
}

export default Navbar;
