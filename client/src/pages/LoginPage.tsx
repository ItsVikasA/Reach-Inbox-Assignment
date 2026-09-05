import { authApi } from '../services/authApi';

export function LoginPage() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-white">
      <div className="w-[340px] rounded-lg border border-gray-100 p-8 text-center shadow-sm">
        <h1 className="text-[22px] font-semibold mb-5">Login</h1>
        <a href={authApi.googleUrl()} className="flex items-center justify-center gap-2 rounded-md bg-green-50 border border-green-100 text-[12px] font-medium py-2 hover:bg-green-100">
          <svg width="14" height="14" viewBox="0 0 48 48"><path fill="#FFC107" d="M43.6 20.1H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.9 1.2 8 3l5.7-5.7C34.3 6.1 29.4 4 24 4 13 4 4 13 4 24s9 20 20 20 20-9 20-20c0-1.3-.1-2.7-.4-3.9z"/><path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.9 1.2 8 3l5.7-5.7C34.3 6.1 29.4 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.1H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C36.9 39.2 44 34 44 24c0-1.3-.1-2.7-.4-3.9z"/></svg>
          Login with Google
        </a>
        <div className="flex items-center gap-2 my-4">
          <div className="h-px flex-1 bg-gray-100" />
          <span className="text-[10px] text-gray-400">or sign up through email</span>
          <div className="h-px flex-1 bg-gray-100" />
        </div>
        {/* Visual-only fields to match screenshot; real auth is Google OAuth. */}
        <input disabled placeholder="Email ID" className="w-full rounded-md bg-gray-50 border border-gray-100 px-3 py-2 text-[11px] mb-2 text-gray-400" title="Google login is the supported sign-in method" />
        <input disabled placeholder="Password" type="password" className="w-full rounded-md bg-gray-50 border border-gray-100 px-3 py-2 text-[11px] mb-3 text-gray-400" title="Google login is the supported sign-in method" />
        <a href={authApi.googleUrl()} className="block w-full rounded-md bg-green-600 text-white text-[12px] font-medium py-2 hover:bg-green-700">
          Login
        </a>
        <p className="mt-3 text-[10px] text-gray-400">Use Google login — email/password fields are visual only.</p>
      </div>
    </div>
  );
}
