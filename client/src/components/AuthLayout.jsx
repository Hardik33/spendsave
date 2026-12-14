import { CheckIcon, WalletIcon } from './Icons.jsx';

// Split-screen layout shared by the login, register and password reset pages
export default function AuthLayout({ children }) {
  return (
    <div className="auth-page">
      <section className="auth-hero">
        <div className="sidebar-brand">
          <span className="logo"><WalletIcon size={20} /></span>
          <span>SpendSave</span>
        </div>
        <div>
          <h1>Know where your money goes.</h1>
          <p>A simple budget tracker built for students. From OSAP to rent to the coffee run.</p>
          <ul className="auth-points">
            <li><CheckIcon size={18} /> Log income and expenses in seconds</li>
            <li><CheckIcon size={18} /> Set monthly budgets for each category</li>
            <li><CheckIcon size={18} /> Get a heads-up at 80% before you overspend</li>
          </ul>
        </div>
        <p className="auth-hero-foot">CPAN 359 · Budget Builders</p>
      </section>

      <section className="auth-form-side">{children}</section>
    </div>
  );
}
