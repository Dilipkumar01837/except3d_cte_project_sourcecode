import { useForm } from 'react-hook-form';
import { Link, useNavigate } from 'react-router-dom';
import { useAuthStore } from '../store/auth.store';
import { AuthCard } from '@/shared/components/ui/AuthCard';
import { Input } from '@/shared/components/ui/Input';
import { FormButton } from '@/shared/components/ui/FormButton';
import { ThemeSwitcher } from '@/shared/components/ui/ThemeSwitcher';

interface RegisterFormData {
  email: string;
  username: string;
  password: string;
  collegeName: string;
  branch: string;
  year: number;
  mobileNumber: string;
  displayName: string;
}

export function RegisterPage() {
  const { register: registerUser, isLoading, error, clearError } = useAuthStore();
  const navigate = useNavigate();

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<RegisterFormData>();

  const onSubmit = (data: RegisterFormData) => {
    clearError();
    void registerUser({
      collegeName: data.collegeName,
      branch: data.branch,
      year: data.year,
      mobileNumber: data.mobileNumber,
      email: data.email,
      username: data.username,
      password: data.password,
      displayName: data.displayName || undefined,
    }).then(() => void navigate('/dashboard'));
  };

  return (
    <>
      <div className="auth-theme">
        <ThemeSwitcher />
      </div>
      <AuthCard title="Create your player" subtitle="Build your profile and enter the game.">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void handleSubmit(onSubmit)(e);
          }}
          className="flex flex-col gap-4"
        >
          {error && (
            <div
              role="alert"
              className="rounded-lg bg-red-500/10 border border-red-500/30 px-4 py-3 text-sm text-red-400"
            >
              {error}
            </div>
          )}

          <Input
            id="displayName"
            label="Display Name"
            type="text"
            autoComplete="name"
            placeholder="Coder Hero"
            error={errors.displayName?.message}
            {...register('displayName')}
          />

          <Input
            id="username"
            label="Username"
            type="text"
            autoComplete="username"
            placeholder="coder_hero"
            error={errors.username?.message}
            {...register('username', {
              required: 'Username is required',
              minLength: { value: 3, message: 'At least 3 characters' },
              maxLength: { value: 20, message: 'At most 20 characters' },
              pattern: {
                value: /^[a-zA-Z0-9_]+$/,
                message: 'Letters, numbers and underscores only',
              },
            })}
          />

          <Input
            id="email"
            label="Email"
            type="email"
            autoComplete="email"
            placeholder="you@example.com"
            error={errors.email?.message}
            {...register('email', {
              required: 'Email is required',
              validate: (value) => {
                const [localPart, domain] = value.split('@');
                return (
                  Boolean(
                    localPart &&
                    !localPart.endsWith('.') &&
                    domain &&
                    domain.includes('.') &&
                    !domain.startsWith('.') &&
                    !domain.endsWith('.'),
                  ) || 'Enter a valid email address'
                );
              },
            })}
          />

          <Input
            id="password"
            label="Password"
            type="password"
            autoComplete="new-password"
            placeholder="••••••••"
            error={errors.password?.message}
            {...register('password', {
              required: 'Password is required',
              minLength: { value: 8, message: 'At least 8 characters' },
            })}
          />

          <Input
            id="collegeName"
            label="College name"
            required
            error={errors.collegeName?.message}
            type="text"
            maxLength={150}
            placeholder="Your college"
            {...register('collegeName', {
              required: 'College name is required',
              validate: (value) => value.trim().length > 0 || 'College name is required',
            })}
          />
          <Input
            id="branch"
            label="Stream / branch"
            required
            error={errors.branch?.message}
            type="text"
            maxLength={100}
            placeholder="Computer Science"
            {...register('branch', {
              required: 'Branch is required',
              validate: (value) => value.trim().length > 0 || 'Branch is required',
            })}
          />
          <div className="flex flex-col gap-1.5">
            <label htmlFor="year" className="text-sm font-medium text-slate-300">
              Year of study
            </label>
            <select
              id="year"
              required
              defaultValue=""
              aria-invalid={Boolean(errors.year)}
              className="rounded-xl border border-white/10 bg-slate-950/70 px-3 py-2.5 text-sm text-slate-100 focus:border-cyan-300/40 focus:outline-none focus:ring-2 focus:ring-cyan-300/20"
              {...register('year', {
                required: 'Year of study is required',
                valueAsNumber: true,
                min: { value: 1, message: 'Choose a year from 1 to 4' },
                max: { value: 4, message: 'Choose a year from 1 to 4' },
              })}
            >
              <option value="" disabled>
                Select your year
              </option>
              <option value="1">1st year</option>
              <option value="2">2nd year</option>
              <option value="3">3rd year</option>
              <option value="4">4th year</option>
            </select>
            {errors.year?.message && <p className="text-xs text-rose-300">{errors.year.message}</p>}
          </div>
          <Input
            id="mobileNumber"
            label="Mobile number (optional)"
            type="tel"
            maxLength={25}
            {...register('mobileNumber')}
          />
          <FormButton type="submit" loading={isLoading}>
            Create Account
          </FormButton>

          <p className="text-center text-sm text-slate-400">
            Already have an account?{' '}
            <Link to="/login" className="text-cyan-300 hover:text-cyan-200">
              Sign in
            </Link>
          </p>
        </form>
      </AuthCard>
    </>
  );
}
