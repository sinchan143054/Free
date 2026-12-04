import { Link } from 'react-router-dom';
import BrandLogo from './BrandLogo';

export default function Footer() {
  return (
    <footer className="footer">
      <div className="container">
        <div className="grid-4" style={{ marginBottom: 34 }}>
          <div>
            <div className="brand" style={{ marginBottom: 12 }}>
              <BrandLogo size={32} showTagline light />
            </div>
            <p style={{ fontSize: '0.86rem', margin: 0, lineHeight: 1.65 }}>
              India&apos;s multi-category freelance marketplace connecting businesses in Bengaluru,
              Hubballi, Mumbai, Delhi NCR, Hyderabad, Pune &amp; beyond with vetted specialists
              across 35+ domains.
            </p>
          </div>

          <div>
            <h4>For Clients</h4>
            <Link to="/get-started">Hire Talent</Link>
            <Link to="/post-project">Post a Project (INR ₹)</Link>
            <Link to="/services">Browse Service Packages</Link>
            <Link to="/freelancers">Discover Indian Talent</Link>
            <Link to="/payments">Invoices &amp; Payment Ledger</Link>
          </div>

          <div>
            <h4>For Freelancers</h4>
            <Link to="/get-started">Start Freelancing</Link>
            <Link to="/projects">Find Open Projects</Link>
            <Link to="/settings">Upload Resume &amp; Portfolio</Link>
            <Link to="/proposals">Manage Proposals</Link>
            <Link to="/messages">Client Inbox</Link>
          </div>

          <div>
            <h4>Popular Domains</h4>
            <Link to="/categories/web-development">Web Development</Link>
            <Link to="/categories/ui-ux-design">UI/UX Design</Link>
            <Link to="/categories/finance-and-accounting">Finance &amp; Accounting</Link>
            <Link to="/categories/interior-design">Interior Design</Link>
            <Link to="/categories/fashion-design">Fashion Design</Link>
          </div>
        </div>

        <div
          style={{
            borderTop: '1px solid rgba(255,255,255,0.08)',
            paddingTop: 20,
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: 'space-between',
            gap: 12,
            fontSize: '0.82rem',
          }}
        >
          <span>&copy; {new Date().getFullYear()} Freelancer Hub. All rights reserved.</span>
          <span>INR (&#8377;) Marketplace &bull; JWT + Google OAuth &bull; Real-Time Socket.IO</span>
        </div>
      </div>
    </footer>
  );
}
