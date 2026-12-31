import React from 'react';
import { useNavigate } from 'react-router-dom';
import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { ToastContainer, toast, Bounce } from 'react-toastify';
import { ThreeDot } from 'react-loading-indicators';
import { useDispatch } from 'react-redux';
import {
    requestForgotOtp,
    verifyForgotOtp,
    resetPassword,
} from '../../redux/features/Login/loginSlice';


const Forgot = () => {
    const navigate = useNavigate();
    const dispatch = useDispatch();
    const [IsRight, setIsRight] = useState(true)
    const [timer, setTimer] = useState(30)
    const [isTimer, setIsTimer] = useState(false)
    const [token, setToken] = useState("")
    const [isOtpLoading, setIsOtpLoading] = useState(false)
    const [isVerifyLoading, setIsVerifyLoading] = useState(false)
    const [isResetLoading, setIsResetLoading] = useState(false)
    useEffect(() => {
        if (!isTimer) return;

        const interval = setInterval(() => {
            setTimer((prev) => {
                if (prev <= 1) {
                    clearInterval(interval);
                    setIsTimer(false);
                    return 30; // Reset for the next OTP request
                }
                return prev - 1;
            });
        }, 1000);

        return () => clearInterval(interval);
    }, [isTimer]);
    const [Form, setForm] = useState({
        email: "",
        otp: "",
        password: "",
        confirmPassword: ""
    })
    const handleChange = (e) => {
        setForm({ ...Form, [e.target.name]: e.target.value })
        console.log(Form.confirmPassword)

    }
    const sentOtp = async () => {
        if (!Form.email.trim()) {
            toast('Email is required', {
                position: "top-right",
                autoClose: 5000,
                hideProgressBar: false,
                closeOnClick: false,
                pauseOnHover: true,
                draggable: true,
                progress: undefined,
                theme: "light",
                transition: Bounce,
            });
            return;
        }
        setIsOtpLoading(true);
        try {
            const action = await dispatch(requestForgotOtp({ email: Form.email }));
            if (requestForgotOtp.fulfilled.match(action)) {
                toast(action.payload?.message || action.payload?.Message || 'OTP sent successfully!', {
                    position: "top-right",
                    autoClose: 5000,
                    hideProgressBar: false,
                    closeOnClick: false,
                    pauseOnHover: true,
                    draggable: true,
                    progress: undefined,
                    theme: "light",
                    transition: Bounce,
                });
                setTimer(30);
                setIsTimer(true);
            } else {
                toast.error(action.payload || 'Something went wrong !', {
                    position: "top-right",
                    autoClose: 5000,
                    hideProgressBar: false,
                    closeOnClick: false,
                    pauseOnHover: true,
                    draggable: true,
                    progress: undefined,
                    theme: "light",
                    transition: Bounce,
                });
            }
        } catch (error) {
            toast.error(error.message || 'Something went wrong', {
                position: "top-right",
                autoClose: 5000,
                hideProgressBar: false,
                closeOnClick: false,
                pauseOnHover: true,
                draggable: true,
                progress: undefined,
                theme: "light",
                transition: Bounce,
            });
        } finally {
            setIsOtpLoading(false);
        }
    }

    const verifyOtp = async () => {
        setIsVerifyLoading(true);
        try {
            const action = await dispatch(
                verifyForgotOtp({
                    email: Form.email,
                    otp: Form.otp,
                })
            );
            if (verifyForgotOtp.fulfilled.match(action)) {
                setIsRight(false);
                const data = action.payload;
                if (data?.resetToken) {
                    localStorage.setItem("token", data.resetToken);
                    setToken(data.resetToken);
                }
            } else {
                toast.error(action.payload || 'Failed to verify OTP', {
                    position: "top-right",
                    autoClose: 5000,
                    theme: "light",
                    transition: Bounce,
                });
            }
        } catch (error) {
            console.error(error);
        } finally {
            setIsVerifyLoading(false);
        }
    }



    const handleReset = async () => {
        setIsResetLoading(true)
        try {

            if (!Form.password.trim() || Form.password !== Form.confirmPassword) {
                toast(Form.password !== Form.confirmPassword ? 'Passwords do not match!' : 'Password is required!', {
                    position: "top-right",
                    autoClose: 5000,
                    hideProgressBar: false,
                    closeOnClick: false,
                    pauseOnHover: true,
                    draggable: true,
                    progress: undefined,
                    theme: "light",
                    transition: Bounce,
                });
                return;
            }
            console.log(
                Form.confirmPassword,
                token)
            const action = await dispatch(
                resetPassword({
                    password: Form.confirmPassword,
                    resetToken: token,
                })
            );

            if (resetPassword.fulfilled.match(action)) {
                toast('Password reset successful!', {
                    position: "top-right",
                    autoClose: 5000,
                    hideProgressBar: false,
                    closeOnClick: false,
                    pauseOnHover: true,
                    draggable: true,
                    progress: undefined,
                    theme: "light",
                    transition: Bounce,
                });
                setTimeout(() => {
                    navigate("/SignIn-Up");
                }, 1500);
            } else {
                toast.error(action.payload || 'Password reset failed', {
                    position: "top-right",
                    autoClose: 5000,
                    hideProgressBar: false,
                    closeOnClick: false,
                    pauseOnHover: true,
                    draggable: true,
                    progress: undefined,
                    theme: "light",
                    transition: Bounce,
                });
            }
            setTimeout(() => {
                // navigate("/SignIn-Up")
            }, 1200);
        } catch (error) {
            console.error(error);
        } finally {
            setIsResetLoading(false)
        }
    }

    return (
        <>
            <ToastContainer
                position="top-right"
                autoClose={5000}
                hideProgressBar={false}
                newestOnTop={false}
                closeOnClick={false}
                rtl={false}
                pauseOnFocusLoss
                draggable
                pauseOnHover
                theme="light"
                transition={Bounce}
            />
            {IsRight ? (
                <div className='flex items-center justify-center w-full min-h-dvh p-4'>
                    <div className='flex-col w-full max-w-sm p-6 rounded-2xl shadow-2xl bg-white flex items-center justify-center gap-3'>
                        <div className='flex items-center justify-center bg-[#EFF6FF] rounded-full w-12 h-12'><img src="/lock.svg" alt="Lock" /></div>
                        <div className='text-xl sm:text-2xl font-semibold text-center'>Forgot your Password?</div>
                        <div className='text-sm text-[#71717B] text-center'>Enter your email address and we'll send you an OTP</div>
                        <div className='flex flex-col w-full gap-1'>
                            <span className='font-semibold text-sm'>Email Address</span>
                            <input className='placeholder:text-[#71717B] bg-[#F6F6F7] rounded-lg w-full min-h-[44px] px-4 py-2 outline-white outline-1' type="text" name='email' placeholder='Enter your email' value={Form.email} onChange={handleChange} />
                        </div>
                        <div className='flex justify-center w-full'>
                            <button
                                onClick={sentOtp}
                                disabled={isTimer || isOtpLoading}
                                className={`flex items-center justify-center w-full min-h-[44px] px-4 py-2 rounded-lg font-semibold text-white
                                        ${isTimer || isOtpLoading
                                        ? "bg-blue-400 cursor-not-allowed"
                                        : "bg-[#2B7FFF] hover:scale-[1.02]"
                                    }`}
                            >
                                {isTimer
                                    ? `Send Again after ${timer}s`
                                    : isOtpLoading
                                        ? <ThreeDot color="#fff" size="small" />
                                        : "Send OTP"}
                            </button>
                        </div>
                        <div className='flex flex-col w-full gap-1'>
                            <span className='font-semibold text-sm'>
                                Enter OTP
                            </span>
                            <input className='placeholder:text-[#71717B] bg-[#F6F6F7] rounded-lg w-full min-h-[44px] px-4 py-2 outline-white outline-1' type="text" name='otp' placeholder='Enter OTP' value={Form.otp} onChange={handleChange} />
                        </div>
                        <div className='flex items-center flex-col gap-2 w-full'>
                            <button onClick={() => verifyOtp()} className='flex items-center justify-center w-full min-h-[44px] bg-[#2B7FFF] px-4 py-2 rounded-lg font-semibold cursor-pointer text-white hover:scale-[1.02] transition-transform'>
                                {isVerifyLoading ? <ThreeDot color="#ffff" size="small" text="" textColor="" /> : "Verify OTP"}
                            </button>
                            <button className='w-full min-h-[44px] px-4 py-2 cursor-pointer text-[#2B7FFF] flex flex-row items-center justify-center gap-1 hover:scale-[1.02] transition-transform'>
                                <img src="/arrow-left.svg" alt="" />
                                <Link to="/SignIn-Up" >
                                    Back to Login
                                </Link>
                            </button>
                        </div>

                    </div>
                </div>
            )
                : (
                    <div className='flex items-center justify-center w-full min-h-dvh p-4'>
                        <div className='flex-col w-full max-w-sm p-6 rounded-2xl shadow-2xl bg-white flex items-center justify-center gap-3'>
                            <div className='flex items-center justify-center bg-[#EFF6FF] rounded-full w-12 h-12'> <img src="/lock.svg" alt="Lock" /></div>
                            <div className='text-xl sm:text-2xl font-semibold text-center'>Create new password</div>
                            <div className='flex flex-col w-full gap-1'>
                                <span className='font-semibold text-sm'>Enter new password</span>
                                <input className='placeholder:text-[#71717B] bg-[#F6F6F7] rounded-lg w-full min-h-[44px] px-4 py-2 outline-white outline-1' type="password" name='password' placeholder='Enter new password' value={Form.password} onChange={handleChange} />
                            </div>

                            <div className='flex flex-col w-full gap-1'>
                                <span className='font-semibold text-sm'>
                                    Confirm password
                                </span>
                                <input className='placeholder:text-[#71717B] bg-[#F6F6F7] rounded-lg w-full min-h-[44px] px-4 py-2 outline-white outline-1' type="password" name='confirmPassword' placeholder='Re-enter your password' value={Form.confirmPassword} onChange={handleChange} />
                            </div>
                            <div className='flex items-center flex-col gap-2 w-full'>
                                <button onClick={() => handleReset()} className='flex items-center justify-center w-full min-h-[44px] bg-[#2B7FFF] px-4 py-2 rounded-lg font-semibold cursor-pointer text-white hover:scale-[1.02] transition-transform'>
                                    {isResetLoading ? <ThreeDot color="#ffff" size="small" text="" textColor="" /> : "Setup new password"}
                                </button>
                                <button className='w-full min-h-[44px] px-4 py-2 cursor-pointer text-[#2B7FFF] flex flex-row items-center justify-center gap-1 hover:scale-[1.02] transition-transform'>
                                    <img src="/arrow-left.svg" alt="" />
                                    <Link to="/SignIn-Up" >
                                        Back to Login
                                    </Link>
                                </button>
                            </div>

                        </div>
                    </div>
                )}
        </>
    );
}

export default Forgot;
