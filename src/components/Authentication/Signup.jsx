import React from 'react';
import { useState, useEffect, useRef } from 'react';
import { ToastContainer, toast, Bounce } from 'react-toastify';
import SignIn from './SignIn';
import { useNavigate } from 'react-router-dom';
import { ThreeDot } from 'react-loading-indicators';
import { useDispatch } from 'react-redux';
import { registerUser } from '../../redux/features/Login/loginSlice';

const Signup = (props) => {
  const dispatch = useDispatch();
  const [Role, setRole] = useState("")
  useEffect(() => {

  }, [])

  const [isLoading, setIsLoading] = useState(false)
  const navigate = useNavigate()
  const [Form, setForm] = useState({
    username: "",
    email: "",
    password: "",
    confirmPassword: "",
    Role: ""
  })
  const [state, setState] = useState(0);

  const handleChange = (e) => {
    setForm({ ...Form, [e.target.name]: e.target.value })
  }
  const submitForm = async () => {
    setIsLoading(true)
    try {

      if (!Form.username.trim()) {
        toast.error('Username is required', {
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
        return
      }
      if (!Form.email.trim()) {
        toast.error('Email is required !', {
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
        return
      }
      if (!Form.password.trim()) {
        toast.error('Password is required !', {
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
        return
      }
      if (Form.password !== Form.confirmPassword) {
        toast.error('Passwords do not match !', {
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
        return
      }

      const action = await dispatch(
        registerUser({
          username: Form.username,
          email: Form.email,
          password: Form.password,
          role: Form.Role.toLowerCase() === "host" ? "host" : "renter",
        })
      );

      if (registerUser.fulfilled.match(action)) {
        const data = action.payload;
        if (data?.verifyToken) {
          localStorage.setItem("verifyToken", data.verifyToken);
        }
        toast.success('Account Created Successfully !', {
          position: "top-right",
          autoClose: 8000,
          hideProgressBar: false,
          closeOnClick: false,
          pauseOnHover: true,
          draggable: true,
          progress: undefined,
          theme: "light",
          transition: Bounce,
        });
        setTimeout(() => {
          navigate("/Verify");
        }, 1500);
      } else {
        toast.error(action.payload || 'Registration failed!', {
          position: "top-right",
          autoClose: 3000,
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
      console.error(error)
      toast.error('An error occurred during registration. Please try again.', {
        position: "top-right",
        autoClose: 5000,
        theme: "light",
        transition: Bounce,
      });
    } finally {
      setIsLoading(false)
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
      <div className='flex min-h-dvh items-center justify-center p-4 text-black'>
        <div className="w-full max-w-sm py-6 rounded-3xl bg-white/85 backdrop-blur-md border border-white/20 shadow-2xl transition-all duration-300">
          <div className='py-2 px-4 flex flex-col items-center gap-1.5 text-center'>
            <span className='text-2xl font-bold text-black'>
              Create Account
            </span>
            <span className='text-[#71717B] text-sm'>
              Join SpareSpace to rent or host neighborhood storage.
            </span>
          </div>
          <div className='px-4 sm:px-6 flex flex-col gap-3 items-stretch w-full mt-2'>
            <div className='flex flex-col gap-1'>
              <span className='px-1 text-black text-sm font-semibold'>Username</span>
              <input onChange={handleChange} className='placeholder:text-[#71717B] bg-[#F6F6F7] rounded-lg w-full min-h-[44px] px-4 py-2 outline-white outline-1' type="text" name='username' placeholder='Enter your username' value={Form.username} />
            </div>
            <div className='flex flex-col gap-1'>
              <span className='px-1 text-black text-sm font-semibold'>Email</span>
              <input onChange={handleChange} className='placeholder:text-[#71717B] bg-[#F6F6F7] rounded-lg w-full min-h-[44px] px-4 py-2 outline-white outline-1' type="email" name='email' placeholder='Enter your Email' value={Form.email} />
            </div>
            <div className='flex flex-col gap-1'>
              <span className='px-1 text-black text-sm font-semibold'>Password</span>
              <input onChange={handleChange} className='placeholder:text-[#71717B] bg-[#F6F6F7] rounded-lg w-full min-h-[44px] px-4 py-2 outline-white outline-1' type="password" name='password' placeholder='Enter your Password' value={Form.password} />
            </div>
            <div className='flex flex-col gap-1'>
              <span className='px-1 text-black text-sm font-semibold'>Confirm password</span>
              <input onChange={handleChange} className='placeholder:text-[#71717B] bg-[#F6F6F7] rounded-lg w-full min-h-[44px] px-4 py-2 outline-white outline-1' type="password" name='confirmPassword' placeholder='Confirm password' value={Form.confirmPassword} />
            </div>
            <div className='flex items-center flex-row gap-2 w-full pt-2 text-black'>
              <button onClick={() => {
                setRole("Host")
                Form.Role = "Host"

              }} className={`flex-1 flex items-center justify-center min-h-[44px] px-4 py-2 rounded-lg font-semibold cursor-pointer ${Role === "Host" ? "bg-[#2B7FFF] text-white" : "bg-[#F6F6F7]"} hover:scale-[1.02] transition-transform`}>Host</button>
              <button onClick={() => {
                setRole("Renter")
                Form.Role = "Renter"

              }} className={`flex-1 flex items-center justify-center min-h-[44px] px-4 py-2 rounded-lg font-semibold cursor-pointer ${Role === "Renter" ? "bg-[#2B7FFF] text-white" : "bg-[#F6F6F7]"} hover:scale-[1.02] transition-transform`}>Renter</button>
            </div>
            <div className='flex items-center w-full pt-2'>
              <button onClick={() => submitForm()} className='flex items-center justify-center w-full min-h-[44px] bg-[#2B7FFF] px-4 py-2 rounded-lg font-semibold cursor-pointer text-white hover:scale-[1.02] transition-transform'>{isLoading ? (<ThreeDot color="#ffff" size="small" text="" textColor="" />) : ("Sign Up")}</button>
            </div>
            <div className='flex flex-row items-center justify-center gap-0.5 text-sm text-[#71717B]'>
              <span>Already have an account? <span className='text-sky-500 hover:text-sky-400 font-semibold cursor-pointer' onClick={() => {
                props.setIsClicked(false)

              }}>Sign In</span></span>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}

export default Signup;


