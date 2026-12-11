// US1 Create an account
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../AuthContext.jsx';
import AuthForm from '../components/AuthForm.jsx';

export default function Register() {
  const { register } = useAuth();
  const navigate = useNavigate();

  return (
    <AuthForm
      title="Create your account"
      subtitle="It's free and takes less than a minute."
      submitLabel="Create account"
      minPasswordLength={8}
      onSubmit={async (email, password) => {
        await register(email, password);
        navigate('/');
      }}
      footer={<>Already have an account? <Link to="/login">Log in</Link></>}
    />
  );
}
