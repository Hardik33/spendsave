// US2 Log in, with a link to US3 Reset password
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../AuthContext.jsx';
import AuthForm from '../components/AuthForm.jsx';

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  // Set by the reset password page after a successful reset
  const { state } = useLocation();

  return (
    <AuthForm
      title="Welcome back"
      subtitle="Log in to see your budget."
      submitLabel="Log in"
      notice={state?.notice}
      passwordLink={<Link to="/forgot-password" className="link small">Forgot password?</Link>}
      onSubmit={async (email, password) => {
        await login(email, password);
        navigate('/');
      }}
      footer={<>New to SpendSave? <Link to="/register">Create an account</Link></>}
    />
  );
}
