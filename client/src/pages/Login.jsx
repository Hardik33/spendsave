// US2 Log in
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../AuthContext.jsx';
import AuthForm from '../components/AuthForm.jsx';

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();

  return (
    <AuthForm
      title="Welcome back"
      subtitle="Log in to see your budget."
      submitLabel="Log in"
      onSubmit={async (email, password) => {
        await login(email, password);
        navigate('/');
      }}
      footer={<>New to SpendSave? <Link to="/register">Create an account</Link></>}
    />
  );
}
