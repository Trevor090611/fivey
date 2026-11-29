import { completed, connect, continueToSite, login } from './auth-client.js';

const status = document.querySelector('#auth-status');
const forms = [...document.querySelectorAll('form[data-stage]')];
const google = document.querySelector('#google');
const modes = document.querySelector('#auth-modes');
let auth;
let email = '';
let busy = false;
let recoverySession = false;
let passwordSaved = false;

const currentUrl = new URL(location.href);
const flow = currentUrl.searchParams.get('flow');
const recoveryLink = flow === 'reset-password' || flow === 'reset-password-v2';
const expiredCallback = new URLSearchParams(currentUrl.hash.slice(1)).get('error_code') === 'otp_expired';
const invalidResetLink = 'This password reset link is invalid or has expired. Select Forgot Password? to request a new one.';
const recoveryToken = recoveryLink ? currentUrl.searchParams.get('token_hash') : null;
const resetComplete = currentUrl.searchParams.get('password-reset') === 'success';
if (recoveryToken || resetComplete || expiredCallback) {
  currentUrl.searchParams.delete('token_hash');
  currentUrl.searchParams.delete('password-reset');
  if (expiredCallback) currentUrl.hash = '';
  history.replaceState(null, '', currentUrl.href);
}

function show(stage) {
  for (const form of forms) form.hidden = form.dataset.stage !== stage;
  modes.hidden = ['password', 'reset-password'].includes(stage);
  forms.find(form => form.dataset.stage === stage)?.querySelector('input')?.focus();
}

async function run(action) {
  if (busy) return;
  busy = true;
  status.textContent = '';
  try {
    await action();
  } catch (error) {
    status.textContent = error.message || 'Something went wrong. Please try again.';
  } finally {
    busy = false;
  }
}

function bind(stage, handler) {
  const form = forms.find(item => item.dataset.stage === stage);
  form.addEventListener('submit', event => {
    event.preventDefault();
    run(() => handler(new FormData(form)));
  });
}

function checked(response) {
  if (response.error) throw response.error;
  return response.data;
}

async function sendCode() {
  checked(await auth.signInWithOtp({ email, options: { shouldCreateUser: true } }));
  status.textContent = 'If a code can be sent to this email, it will arrive shortly. Check your inbox and spam folder.';
}

bind('reset-password', async values => {
  if (!passwordSaved) {
    const password = values.get('password');
    if (password !== values.get('confirm')) throw new Error('Your passwords must match.');
    if (!recoverySession) {
      if (!recoveryToken) throw new Error(invalidResetLink);
      // Email previews can load this page. Redeem the one-time token only on form submission.
      const { data, error } = await auth.verifyOtp({ token_hash: recoveryToken, type: 'recovery' });
      if (!data?.session || error) {
        if (error?.status === 429 || error?.name === 'AuthRetryableFetchError') throw error;
        show('recover-email');
        throw new Error('This password reset link is invalid or has expired. Enter your email to request a new one.');
      }
      recoverySession = true;
    }
    checked(await auth.updateUser({ password }));
    passwordSaved = true;
  }
  const result = await auth.signOut({ scope: 'local' });
  if (result.error) throw new Error('Your password was saved. Click Save new password again to return to log in.');
  const destination = new URL(login.href);
  destination.searchParams.set('password-reset', 'success');
  location.replace(destination.href);
});

try {
  auth = await connect();
  if (!auth) {
    status.textContent = 'Fivey sign-in is being set up.';
  } else {
    const { data: { subscription } } = auth.onAuthStateChange(event => {
      if (event !== 'PASSWORD_RECOVERY' || !forms.some(form => form.dataset.stage === 'reset-password')) return;
      recoverySession = true;
      status.textContent = '';
      show('reset-password');
    });
    const user = recoveryLink || expiredCallback ? null : (await auth.getUser()).data.user;
    if (completed(user) && !recoverySession && !resetComplete) {
      subscription.unsubscribe();
      continueToSite();
    } else {
      status.textContent = resetComplete ? 'Your password was updated. Log in with your new password.' : '';
      show(recoverySession || recoveryToken ? 'reset-password' : !resetComplete && user?.email_confirmed_at ? 'password' : 'login');
      if ((recoveryLink && !recoveryToken) || expiredCallback) status.textContent = invalidResetLink;
      const forgotPassword = document.querySelector('#forgot-password');
      if (forgotPassword) {
        const loginEmail = document.querySelector('[data-stage="login"] input[name="email"]');
        const recoveryEmail = document.querySelector('[data-stage="recover-email"] input[name="email"]');
        forgotPassword.addEventListener('click', () => {
          if (busy) return;
          recoveryEmail.value = loginEmail.value;
          status.textContent = '';
          show('recover-email');
        });
        document.querySelector('#cancel-recovery').addEventListener('click', () => {
          if (busy) return;
          status.textContent = '';
          show('login');
        });
        bind('recover-email', async values => {
          checked(await auth.resetPasswordForEmail(values.get('email').trim(), { redirectTo: login.href }));
          status.textContent = 'If a Fivey account uses that email, a reset link will arrive shortly. Open it to choose a new password.';
        });
      }
      document.querySelector('#show-signup').addEventListener('click', () => show('email'));
      document.querySelector('#show-login').addEventListener('click', () => show('login'));
      document.querySelector('#resend').addEventListener('click', () => run(sendCode));
      google.addEventListener('click', () => run(async () => {
        checked(await auth.signInWithOAuth({ provider: 'google', options: { redirectTo: login.href } }));
      }));
      bind('login', async values => {
        const response = await auth.signInWithPassword({
          email: values.get('email').trim(), password: values.get('password')
        });
        if (response.error?.code === 'invalid_credentials') {
          throw new Error('Incorrect email address or password. Please try again.');
        }
        const result = checked(response);
        if (completed(result.user)) continueToSite();
        else show('password');
      });
      bind('email', async values => {
        email = values.get('email').trim();
        await sendCode();
        show('verify');
      });
      bind('verify', async values => {
        const result = checked(await auth.verifyOtp({
          email, token: values.get('code').trim(), type: 'email'
        }));
        if (completed(result.user)) {
          await auth.signOut({ scope: 'local' });
          show('login');
          status.textContent = 'An account already exists. Log in using your password or Google.';
        } else {
          show('password');
          status.textContent = 'Email verified. Create your password to finish.';
        }
      });
      bind('password', async values => {
        const password = values.get('password');
        const username = String(values.get('username') || '').trim();
        const role = values.get('role');
        if (!username) throw new Error('Enter a username to continue.');
        if (!['student', 'teacher'].includes(role)) throw new Error('Choose whether you are a student or teacher.');
        if (password !== values.get('confirm')) throw new Error('Your passwords must match.');
        const user = checked(await auth.getUser()).user;
        if (!user?.email_confirmed_at || completed(user)) throw new Error('Verify your email before creating a password.');
        checked(await auth.updateUser({ password, data: {
          ...user.user_metadata,
          fivey_password_ready: true,
          fivey_username: username,
          fivey_role: role
        } }));
        continueToSite();
      });
    }
  }
} catch {
  status.textContent = 'Fivey sign-in could not load. Refresh the page to try again.';
}
