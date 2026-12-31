import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { useDispatch } from 'react-redux';
import {
  setGpsLocation,
  confirmGpsLocation,
  clearGpsLocation
} from '../../../redux/features/Form/formSlice';
import GpsLocationCapture from '../../Location/GpsLocationCapture';
import { isConfirmedGpsCapture } from '../../../utils/gps';
import {
  ArrowLeft,
  Check,
  Warehouse,
  Home,
  Layers,
  Car,
  Package,
  Building,
  Sparkles,
  AlertCircle
} from 'lucide-react';

const Page1 = ({ setActivePage, ActivePage, progress, formData, handleChangeForm, checkListItems, handleSaveDraft }) => {
  const dispatch = useDispatch();
  const [gpsNotice, setGpsNotice] = useState('');
  const [addressNotice, setAddressNotice] = useState('');
  const [addressManuallyEdited, setAddressManuallyEdited] = useState(false);
  const [pendingAddressReplace, setPendingAddressReplace] = useState(null);

  const hasExistingAddress = () =>
    Boolean(
      String(formData.street || '').trim() ||
      String(formData.city || '').trim() ||
      String(formData.state || '').trim() ||
      String(formData.pincode || '').trim()
    );

  const applyDetectedAddress = (address) => {
    handleChangeForm('street', address.street || '');
    handleChangeForm('city', address.city || '');
    handleChangeForm('state', address.state || '');
    handleChangeForm('pincode', address.pincode || '');
    setAddressManuallyEdited(false);
    setPendingAddressReplace(null);

    const missingFields = [];
    if (!address.street) missingFields.push('street address');
    if (!address.city) missingFields.push('city');
    if (!address.state) missingFields.push('state');
    if (!address.pincode) missingFields.push('pincode');

    setAddressNotice(
      missingFields.length > 0
        ? `Address auto-filled from location. Please enter the missing field(s): ${missingFields.join(', ')}.`
        : 'Address auto-filled from your selected location. You can still edit any field.'
    );
  };

  const handleAddressDetected = (result) => {
    if (!result?.ok || !result.address) {
      setPendingAddressReplace(null);
      setAddressNotice('');
      return;
    }

    const detected = result.address;
    const isDifferent =
      String(formData.street || '').trim() !== String(detected.street || '').trim() ||
      String(formData.city || '').trim() !== String(detected.city || '').trim() ||
      String(formData.state || '').trim() !== String(detected.state || '').trim() ||
      String(formData.pincode || '').trim() !== String(detected.pincode || '').trim();

    if (hasExistingAddress() && (addressManuallyEdited || isDifferent)) {
      setPendingAddressReplace({
        address: detected,
        formattedAddress: result.formattedAddress || '',
      });
      setAddressNotice('');
      return;
    }

    applyDetectedAddress(detected);
  };

 
  


  // Steps definition for the Stepper
  const steps = [
    { id: 1, label: 'Basic Info' },
    { id: 2, label: 'Images' },
    { id: 3, label: 'Details' },
    { id: 4, label: 'Availability' },
    { id: 5, label: 'Review' }
  ];

  // Category cards definition matching canonical backend categories
  const categories = [
    { id: 'Garage', label: 'Garage', icon: Warehouse, description: 'Secure enclosed garage space' },
    { id: 'Room', label: 'Spare Room', icon: Home, description: 'Private indoor storage room' },
    { id: 'Attic', label: 'Attic', icon: Home, description: 'Dry, elevated loft or attic space' },
    { id: 'Basement', label: 'Basement', icon: Layers, description: 'Cool, subterranean basement storage' },
    { id: 'Parking', label: 'Parking', icon: Car, description: 'Open driveway or private parking slot' },
    { id: 'Storage Unit', label: 'Storage Unit', icon: Package, description: 'Self-contained lockable container' },
    { id: 'Warehouse', label: 'Warehouse', icon: Building, description: 'Large scale commercial warehouse' },
    { id: 'Shed', label: 'Shed', icon: Package, description: 'Weatherproof outdoor storage shed' }
  ];



  // Framer Motion Animation Variants
  const pageVariants = {
    hidden: { opacity: 0, y: 15 },
    visible: {
      opacity: 1,
      y: 0,
      transition: { duration: 0.5, ease: 'easeOut', staggerChildren: 0.1 }
    }
  };

  const headerVariants = {
    hidden: { opacity: 0, y: -20 },
    visible: {
      opacity: 1,
      y: 0,
      transition: { type: 'spring', stiffness: 100, damping: 15 }
    }
  };

  const cardVariants = {
    hidden: { opacity: 0, y: 20 },
    visible: {
      opacity: 1,
      y: 0,
      transition: { type: 'spring', stiffness: 100, damping: 15 }
    }
  };

  const sidebarVariants = {
    hidden: { opacity: 0, x: 30 },
    visible: {
      opacity: 1,
      x: 0,
      transition: { type: 'spring', stiffness: 80, damping: 14 }
    }
  };


  return (
    <motion.div
      variants={pageVariants}
      initial="hidden"
      animate="visible"
      className="h-full overflow-y-auto bg-[#FBFDFE] text-slate-800 font-sans selection:bg-[#2B7FFF]/10 selection:text-[#2B7FFF] scrollbar-thin"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-5 sm:py-8 space-y-6 sm:space-y-8">

        {/* 1. PAGE HEADER */}
        <motion.header variants={headerVariants} className="space-y-4">
          <button className="group flex items-center gap-2 text-slate-500 hover:text-[#2B7FFF] transition-colors text-sm font-semibold cursor-pointer">
            <motion.span whileHover={{ x: -3 }} className="inline-block">
              <ArrowLeft className="w-4 h-4" />
            </motion.span>
            Back to Dashboard
          </button>

          <div>
            <h1 className="text-3xl font-extrabold tracking-tight text-slate-950 flex items-center gap-2">
              List Your Space
              <Sparkles className="w-5 h-5 text-[#2B7FFF] animate-pulse" />
            </h1>
            <p className="text-sm font-medium text-slate-500 mt-1">
              Complete the details below to start earning.
            </p>
          </div>
        </motion.header>

        {/* 2. PROGRESS STEPPER */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.1, duration: 0.5 }}
          className="bg-white border border-slate-100 p-6 rounded-2xl shadow-[0_8px_30px_rgb(0,0,0,0.02)] max-w-4xl mx-auto"
        >
          <div className="relative flex items-center justify-between w-full">
            {/* Background Connector Line */}
            <div className="absolute top-5 left-0 right-0 h-0.5 bg-slate-100 -translate-y-1/2 z-0" />

            {steps.map((step, idx) => {
              const isActive = step.id === 1;

              return (
                <div key={step.id} className="relative z-10 flex flex-col items-center flex-1">
                  <div
                    className={`w-10 h-10 rounded-full flex items-center justify-center text-sm font-semibold transition-all duration-300 ${isActive
                      ? 'bg-[#2B7FFF] text-white ring-4 ring-blue-100'
                      : 'bg-white border-2 border-slate-200 text-slate-400 cursor-not-allowed'
                      }`}
                  >
                    {step.id}
                  </div>
                  <span
                    className={`mt-2.5 text-xs font-semibold tracking-wide uppercase hidden sm:block ${isActive ? 'text-slate-900 font-bold' : 'text-slate-400'
                      }`}
                  >
                    {step.label}
                  </span>
                </div>
              );
            })}
          </div>
        </motion.div>

        {/* 3. MAIN CONTENT GRID */}
        <div className="grid grid-cols-1 lg:grid-cols-10 gap-8 items-start">

          {/* LEFT FORM SECTION (70%) */}
          <motion.div variants={cardVariants} className="lg:col-span-7">
            <div className="bg-white border border-slate-100 rounded-2xl p-6 md:p-8 shadow-[0_8px_30px_rgb(0,0,0,0.02)] space-y-8">

              {/* Heading */}
              <div className="border-b border-slate-100 pb-5">
                <h2 className="text-xl font-bold text-slate-900">Basic Information</h2>
                <p className="text-sm font-medium text-slate-500 mt-1">
                  Let's start with the basic information about your storage space.
                </p>
              </div>

              {/* Form Fields */}
              <div className="space-y-6">

                {/* Title */}
                <div className="space-y-2">
                  <label className="block text-sm font-semibold text-slate-700">
                    Storage Space Title <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    name="title"
                    placeholder="Example: Downtown Garage"
                    value={formData.title}
                    onChange={(e) => {
                      handleChangeForm("title",e.target.value)
                    }
                    }
                    className="w-full px-4 py-3 rounded-xl border border-slate-200 text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#2B7FFF]/20 focus:border-[#2B7FFF] transition-all bg-[#FBFDFE] hover:border-slate-300"
                  />
                </div>

                {/* Description */}
                <div className="space-y-2">
                  <label className="block text-sm font-semibold text-slate-700">
                    Short Description <span className="text-red-500">*</span>
                  </label>
                  <textarea
                    name="description"
                    rows={4}
                    placeholder="Describe your storage space..."
                    value={formData.description}
                    onChange={(e) => {
                      handleChangeForm("description",e.target.value)
                    }
                    }
                    className="w-full px-4 py-3 rounded-xl border border-slate-200 text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#2B7FFF]/20 focus:border-[#2B7FFF] transition-all bg-[#FBFDFE] hover:border-slate-300 resize-none"
                  />
                </div>

                {/* Category Selector */}
                <div className="space-y-3">
                  <label className="block text-sm font-semibold text-slate-700">
                    Category <span className="text-red-500">*</span>
                  </label>
                  <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                    {categories.map((cat) => {
                      const IconComponent = cat.icon;
                      const isSelected = formData.category === cat.id;

                      return (
                        <motion.button
                          type="button"
                          key={cat.id}
                          whileHover={{ scale: 1.03, y: -2 }}
                          whileTap={{ scale: 0.98 }}
                          onClick={() => handleChangeForm("category", cat.id)}
                          className={`p-4 rounded-xl border flex flex-col items-center justify-center text-center gap-3 transition-all duration-300 cursor-pointer ${isSelected
                            ? 'border-[#2B7FFF] bg-blue-50/20 shadow-[0_0_15px_rgba(43,127,255,0.12)] text-[#2B7FFF]'
                            : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:shadow-[0_4px_12px_rgba(0,0,0,0.02)]'
                            }`}
                        >
                          <div className={`p-2.5 rounded-xl transition-colors ${isSelected ? 'bg-[#2B7FFF]/10' : 'bg-slate-50 text-slate-500'
                            }`}>
                            <IconComponent className="w-5.5 h-5.5" />
                          </div>
                          <div>
                            <span className="block text-xs font-bold tracking-wide uppercase">
                              {cat.label}
                            </span>
                            <span className="text-[10px] text-slate-400 font-medium block mt-0.5 leading-tight">
                              {cat.description}
                            </span>
                          </div>
                        </motion.button>
                      );
                    })}
                  </div>
                </div>

                {/* Location Capture & Auto-Detected Address Group */}
                <div className="space-y-4 pt-2">
                  {/* Dual Location Capture (Browser GPS + Google Maps Link) */}
                  <div className="space-y-2">
                    <GpsLocationCapture
                      gpsLocation={formData.gpsLocation}
                      onCapture={(coords) => {
                        setGpsNotice('');
                        dispatch(setGpsLocation(coords));
                      }}
                      onConfirm={() => {
                        setGpsNotice('');
                        dispatch(confirmGpsLocation());
                      }}
                      onClear={() => {
                        setPendingAddressReplace(null);
                        setAddressNotice('');
                        dispatch(clearGpsLocation());
                      }}
                      onAddressDetected={handleAddressDetected}
                    />
                    {gpsNotice && (
                      <div className="flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-amber-50 border border-amber-200 text-xs font-semibold text-amber-800">
                        <AlertCircle className="w-4 h-4 shrink-0 text-amber-600" />
                        <span>{gpsNotice}</span>
                      </div>
                    )}
                  </div>

                  {/* Overwrite confirmation when user already entered address manually */}
                  {pendingAddressReplace && (
                    <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 space-y-2.5 text-xs text-amber-950">
                      <div className="flex items-start gap-2">
                        <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                        <div className="space-y-1">
                          <p className="font-bold">
                            Replace existing address fields?
                          </p>
                          <p className="text-[11px] text-amber-900">
                            A new address was detected from your selected location
                            {pendingAddressReplace.formattedAddress
                              ? `: "${pendingAddressReplace.formattedAddress}"`
                              : '.'}
                          </p>
                        </div>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => applyDetectedAddress(pendingAddressReplace.address)}
                          className="px-3.5 py-2 min-h-[40px] rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-bold transition cursor-pointer"
                        >
                          Replace Address
                        </button>
                        <button
                          type="button"
                          onClick={() => setPendingAddressReplace(null)}
                          className="px-3.5 py-2 min-h-[40px] rounded-xl bg-white border border-amber-200 hover:bg-amber-100 text-amber-900 font-bold transition cursor-pointer"
                        >
                          Keep Current Address
                        </button>
                      </div>
                    </div>
                  )}

                  {addressNotice && (
                    <div className="flex items-start gap-2 px-3.5 py-2.5 rounded-xl bg-blue-50 border border-blue-200 text-xs font-medium text-blue-900">
                      <Check className="w-4 h-4 shrink-0 text-[#2B7FFF] mt-0.5" />
                      <span>{addressNotice}</span>
                    </div>
                  )}

                  <label className="block text-sm font-semibold text-slate-700 pt-1">
                    Address <span className="text-red-500">*</span>
                  </label>
                  <div className="space-y-4">
                    <input
                      type="text"
                      name="street"
                      placeholder="Street Address"
                      value={formData.street}
                      onChange={(e) => {
                        setAddressManuallyEdited(true);
                        handleChangeForm("street", e.target.value);
                      }}
                      className="w-full px-4 py-3 rounded-xl border border-slate-200 text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#2B7FFF]/20 focus:border-[#2B7FFF] transition-all bg-[#FBFDFE] hover:border-slate-300"
                    />

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                      <input
                        type="text"
                        name="city"
                        placeholder="City"
                        value={formData.city}
                        onChange={(e) => {
                          setAddressManuallyEdited(true);
                          handleChangeForm("city", e.target.value);
                        }}
                        className="w-full px-4 py-3 rounded-xl border border-slate-200 text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#2B7FFF]/20 focus:border-[#2B7FFF] transition-all bg-[#FBFDFE] hover:border-slate-300"
                      />
                      <input
                        type="text"
                        name="state"
                        placeholder="State"
                        value={formData.state}
                        onChange={(e) => {
                          setAddressManuallyEdited(true);
                          handleChangeForm("state", e.target.value);
                        }}
                        className="w-full px-4 py-3 rounded-xl border border-slate-200 text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#2B7FFF]/20 focus:border-[#2B7FFF] transition-all bg-[#FBFDFE] hover:border-slate-300"
                      />
                      <input
                        type="text"
                        inputMode="numeric"
                        maxLength={6}
                        name="pincode"
                        placeholder="Pincode"
                        value={formData.pincode}
                        onChange={(e) => {
                          setAddressManuallyEdited(true);
                          handleChangeForm("pincode", e.target.value);
                        }}
                        className="w-full px-4 py-3 rounded-xl border border-slate-200 text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#2B7FFF]/20 focus:border-[#2B7FFF] transition-all bg-[#FBFDFE] hover:border-slate-300"
                      />
                    </div>
                  </div>
                </div>

              </div>

              {/* Navigation Controls inside card */}
              <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-3 pt-6 border-t border-slate-100">
                <button
                  type="button"
                  disabled
                  className="w-full sm:w-auto px-6 py-3 min-h-[44px] text-sm font-semibold text-slate-400 bg-slate-50 border border-slate-100 rounded-xl cursor-not-allowed"
                >
                  Previous
                </button>

                <div className="flex items-center gap-2 sm:gap-3 w-full sm:w-auto">
                  <motion.button
                    type="button"
                    onClick={handleSaveDraft}
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.98 }}
                    className="flex-1 sm:flex-initial px-4 sm:px-6 py-3 min-h-[44px] text-sm font-semibold text-slate-600 bg-white hover:bg-slate-50 rounded-xl border border-slate-200 transition-colors cursor-pointer"
                  >
                    Save Draft
                  </motion.button>

                  <motion.button
                    onClick={() => {
                      if (!isConfirmedGpsCapture(formData.gpsLocation)) {
                        setGpsNotice(
                          'Please capture or extract and confirm your storage space location before proceeding.'
                        );
                        return;
                      }
                      setGpsNotice('');
                      setActivePage(ActivePage + 1);
                    }}
                    type="button"
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.98 }}
                    className="flex-1 sm:flex-initial px-5 sm:px-6 py-3 min-h-[44px] text-sm font-semibold text-white bg-[#2B7FFF] hover:bg-[#1A6EEE] rounded-xl flex items-center justify-center gap-2 shadow-[0_4px_15px_rgba(43,127,255,0.18)] transition-colors cursor-pointer"
                  >
                    Next <span>→</span>
                  </motion.button>
                </div>
              </div>

            </div>
          </motion.div>

          {/* RIGHT PREVIEW & LISTING PROGRESS (30%) */}
          <motion.div
            variants={sidebarVariants}
            className="lg:col-span-3 lg:sticky lg:top-8 space-y-6"
          >
            {/* Listing Progress Card */}
            <div className="bg-white border border-slate-100 rounded-2xl p-5 shadow-[0_8px_30px_rgb(0,0,0,0.02)] space-y-4">
              <div className="space-y-2">
                <div className="flex justify-between items-center text-xs">
                  <span className="font-bold text-slate-700">Listing Progress</span>
                  <span className="font-extrabold text-[#2B7FFF]">{progress}%</span>
                </div>
                <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                  <motion.div
                    initial={{ width: 0 }}
                    animate={{ width: `${progress}%` }}

                    transition={{ duration: 0.5, ease: 'easeOut' }}
                    className="h-full bg-[#2B7FFF] rounded-full"
                  />
                </div>
              </div>

              {/* Checklist */}
              <div className="space-y-3 pt-1">
                <h5 className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                  Required Checklist
                </h5>
                <div className="space-y-2.5">
                  {checkListItems.map((item, index) => {
                    const isFuture = index > 3;
                    return (
                      <div key={item.id} className="flex items-center gap-3 text-xs">
                        {item.completed ? (
                          <div className="w-4 h-4 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center shrink-0">
                            <Check className="w-3 h-3 stroke-[3.5]" />
                          </div>
                        ) : (
                          <div className="w-4 h-4 rounded-full border-2 border-slate-200 bg-white shrink-0" />
                        )}
                        <span
                          className={`font-semibold transition-colors ${item.completed
                            ? 'text-slate-400 line-through decoration-slate-300'
                            : isFuture
                              ? 'text-slate-400 font-medium'
                              : 'text-slate-600'
                            }`}
                        >
                          {item.label}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

          </motion.div>

        </div>

      </div>
    </motion.div>
  );
};

export default Page1;
