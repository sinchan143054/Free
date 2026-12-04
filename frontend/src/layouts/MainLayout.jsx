import Navbar from '../components/Navbar';
import Footer from '../components/Footer';
import ChatbotWidget from '../components/ChatbotWidget';
import SplashScreen from '../components/SplashScreen';

export default function MainLayout({ children }) {
  return (
    <div className="app-shell">
      <SplashScreen />
      <Navbar />
      <main style={{ flex: 1 }}>{children}</main>
      <Footer />
      <ChatbotWidget />
    </div>
  );
}
