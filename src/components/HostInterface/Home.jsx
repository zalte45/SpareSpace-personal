import { useState } from 'react';
import { useSelector } from 'react-redux';
import { motion, AnimatePresence } from 'framer-motion';
import { Menu as MenuIcon, X } from 'lucide-react';
import Menu from './Menu';
import DashBoard from './DashBoard';
import Booking from './Booking';
import Profile from './Profile';
import Earning from './Earning';
import Message from './Message';
import Analytics from './Analytics';
import MySpace from './MySpace';
import ListSpace from './ListSpace';

const PAGE_LABELS = {
  DashBoard: 'Dashboard',
  MySpace: 'My Spaces',
  Booking: 'Bookings',
  Earning: 'Earnings',
  Message: 'Messages',
  Analytics: 'Analytics',
  ListSpace: 'List New Space',
  Profile: 'Profile',
};

const Home = () => {
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [ActivePage, setActivePage] = useState('DashBoard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const unreadMessages = useSelector((state) => state.message?.totalUnreadCount || 0);

  const handleSetActivePage = (page) => {
    setActivePage(page);
    setMobileMenuOpen(false);
  };

  return (
    <div className="flex flex-col lg:flex-row w-full min-h-dvh lg:h-dvh bg-gray-50 overflow-x-clip">
      {/* Mobile / Tablet Compact Header (< lg) */}
      <header className="lg:hidden sticky top-0 z-40 h-14 px-3 bg-white border-b border-gray-200 flex items-center justify-between gap-3 shrink-0 shadow-2xs">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-gray-700 hover:bg-gray-100 cursor-pointer relative shrink-0"
            aria-label="Open host navigation menu"
          >
            <MenuIcon size={22} />
            {unreadMessages > 0 && (
              <span className="absolute top-2 right-2 w-2.5 h-2.5 rounded-full bg-[#2B7FFF] ring-2 ring-white" />
            )}
          </button>
          <div className="flex items-center gap-2 min-w-0">
            <img
              src="/box-stroke-rounded.svg"
              alt="SpareSpace"
              className="w-8 h-8 rounded-lg p-1.5 bg-[#2B7FFF] shrink-0"
            />
            <span className="text-sm font-extrabold text-gray-900 truncate">
              {PAGE_LABELS[ActivePage] || 'Host Panel'}
            </span>
          </div>
        </div>
      </header>

      {/* Mobile / Tablet Slide-in Drawer (< lg) */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <div className="lg:hidden fixed inset-0 z-50 flex">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setMobileMenuOpen(false)}
              className="fixed inset-0 bg-black/45 backdrop-blur-xs"
            />
            <motion.div
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ type: 'spring', stiffness: 360, damping: 32 }}
              className="relative z-10 w-[260px] max-w-[82vw] h-full bg-white shadow-2xl flex flex-col"
            >
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="absolute top-3 right-3 z-20 min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl text-gray-500 hover:bg-gray-100 cursor-pointer"
                aria-label="Close navigation menu"
              >
                <X size={20} />
              </button>
              <Menu
                isCollapsed={false}
                setIsCollapsed={() => {}}
                ActivePage={ActivePage}
                setActivePage={handleSetActivePage}
              />
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Desktop Collapsible Sidebar (lg+) */}
      <motion.div
        layout
        animate={{ width: isCollapsed ? '72px' : '200px' }}
        transition={{
          type: 'spring',
          stiffness: 400,
          damping: 30,
        }}
        className="hidden lg:block border-r border-gray-200 shrink-0 h-dvh overflow-hidden bg-white"
      >
        <Menu
          isCollapsed={isCollapsed}
          setIsCollapsed={setIsCollapsed}
          ActivePage={ActivePage}
          setActivePage={setActivePage}
        />
      </motion.div>

      {/* Main Content Area */}
      <main className="flex-1 min-w-0 h-[calc(100dvh-3.5rem)] lg:h-dvh overflow-y-auto overflow-x-clip">
        {ActivePage === 'DashBoard' && (
          <DashBoard ActivePage={ActivePage} setActivePage={handleSetActivePage} />
        )}
        {ActivePage === 'Booking' && <Booking />}
        {ActivePage === 'Profile' && <Profile />}
        {ActivePage === 'Earning' && <Earning />}
        {ActivePage === 'Message' && <Message />}
        {ActivePage === 'Analytics' && <Analytics />}
        {ActivePage === 'ListSpace' && <ListSpace />}
        {ActivePage === 'MySpace' && (
          <MySpace ActivePage={ActivePage} setActivePage={handleSetActivePage} />
        )}
      </main>
    </div>
  );
};

export default Home;
