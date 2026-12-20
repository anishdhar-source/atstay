import Navbar from "./components/Navbar";
import { Routes, Route, useLocation, Navigate } from "react-router-dom";
import { PAYMENT_FORM_URL } from "./config/paymentForm";
import Home from "./pages/Home";
import Footer from "./components/Footer";
import AllRooms from "./pages/AllRooms";
import RoomDetails from "./pages/RoomDetails";
import MyBookings from "./pages/MyBookings";
import PaymentCallback from "./pages/PaymentCallback";
import HotelReg from "./components/HotelReg";
import Layout from "./pages/hotelOwner/Layout";
import Dashboard from "./pages/hotelOwner/Dashboard";
import AddRoom from "./pages/hotelOwner/AddRoom";
import ListRoom from "./pages/hotelOwner/ListRoom";
import { Toaster } from "react-hot-toast";
import { useAppContext } from "./context/AppContext";
import PrivacyPolicy from "./pages/PrivacyPolicy";
import Terms from "./pages/Terms";
import RefundPolicy from "./pages/RefundPolicy";
import Contact from "./pages/Contact";
import About from "./pages/About";
import Experiences from "./pages/Experiences";
import ExperienceDetails from "./pages/ExperienceDetails";
import AddExperience from "./pages/hotelOwner/AddExperience";
import ListExperience from "./pages/hotelOwner/ListExperience";
import HelpCenter from "./pages/HelpCenter";
import SafetyInformation from "./pages/SafetyInformation";
import Accessibility from "./pages/Accessibility";
import Press from "./pages/Press";
import Careers from "./pages/Careers";
import Blog from "./pages/Blog";

function App() {
  const isOwnerPath = useLocation().pathname.includes("owner");
  const { showHotelReg } = useAppContext();
  return (
    <div>
      <Toaster />
      {!isOwnerPath && <Navbar />}
      {showHotelReg && <HotelReg />}

      <div className="min-h-[70vh]">
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/rooms" element={<AllRooms />} />
          <Route path="/about" element={<About />} />
          <Route path="/experience" element={<Experiences />} />
          <Route path="/experiences" element={<Experiences />} />
          <Route path="/experiences/:id" element={<ExperienceDetails />} />
          <Route path="/help-center" element={<HelpCenter />} />
          <Route path="/safety-information" element={<SafetyInformation />} />
          <Route path="/accessibility" element={<Accessibility />} />
          <Route path="/blog" element={<Blog />} />
          <Route path="/blog/:slug" element={<Blog />} />
          <Route path="/press" element={<Press />} />
          <Route path="/careers" element={<Careers />} />
          <Route path="/rooms/:id" element={<RoomDetails />} />
          {/* While payments go through the Cashfree form there are no accounts, so these pages send guests home. */}
          <Route path="/my-bookings" element={PAYMENT_FORM_URL ? <Navigate to="/" replace /> : <MyBookings />} />
          <Route path="/payment/callback" element={PAYMENT_FORM_URL ? <Navigate to="/" replace /> : <PaymentCallback />} />
          <Route path="/owner" element={PAYMENT_FORM_URL ? <Navigate to="/" replace /> : <Layout />}>
            <Route index element={<Dashboard />} />
            <Route path="add-room" element={<AddRoom />} />
            <Route path="list-room" element={<ListRoom />} />
            <Route path="add-experience" element={<AddExperience />} />
            <Route path="experiences" element={<ListExperience />} />
          </Route>
          <Route path="/privacy-policy" element={<PrivacyPolicy />} />
          <Route path="/terms" element={<Terms />} />
          <Route path="/refund-policy" element={<RefundPolicy />} />
          <Route path="/contact" element={<Contact />} />
        </Routes>
      </div>
      <Footer />
    </div>
  );
}

export default App;
