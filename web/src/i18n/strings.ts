// UI strings: [Hinglish, English]. Ported from the design demo (docs/design/Main.dc.html, dict()).
// Course content (lessons, quiz, energy, techniques) lives in src/content/.

export type Pair = readonly [string, string];

export const S = {
  // Login + onboarding
  loginTag: ['Apna samay, apne haath mein.', 'Own your time, one hour at a time.'],
  loginTitle: ['Login karo', 'Log in'],
  emailLabel: ['Email ID', 'Email address'],
  emailPh: ['aap@example.com', 'you@example.com'],
  sendCode: ['Code bhejo', 'Send code'],
  sending: ['Bhej rahe hain…', 'Sending…'],
  codeTitle: ['Code daalo', 'Enter the code'],
  codeSent: ['{email} par 6-digit code bheja hai.', 'We sent a 6-digit code to {email}.'],
  codeLabel: ['6-digit code', '6-digit code'],
  verify: ['Login karo', 'Log in'],
  verifying: ['Check kar rahe hain…', 'Checking…'],
  changeEmail: ['Email badlo', 'Change email'],
  resend: ['Code dobara bhejo', 'Resend code'],
  resendIn: ['{s} sec mein dobara bhej sakte ho', 'You can resend in {s}s'],
  demoCode: ['Demo mode: email nahi jaata. Aapka code hai', 'Demo mode: no email is sent. Your code is'],
  useCode: ['Yeh code bharo', 'Fill this code'],
  errInvalidEmail: ['Sahi email ID daalo, jaise naam@gmail.com', 'Enter a valid email, like name@gmail.com'],
  errWrongCode: ['Code galat hai. {n} koshish baaki.', 'Wrong code. {n} tries left.'],
  errExpired: ['Code expire ho gaya. Naya code mangwao.', 'That code has expired. Ask for a new one.'],
  errTooMany: ['Bahut galat koshish. Naya code mangwao.', 'Too many wrong tries. Ask for a new code.'],
  errTooSoon: ['Thoda ruko, {s} sec baad dobara bhejo.', 'Please wait {s}s before resending.'],
  errMail: ['Email nahi bhej paaye. Thodi der baad try karo.', 'Couldn’t send the email. Try again shortly.'],
  errNetwork: ['Server se connect nahi ho paaya. Internet check karo.', 'Can’t reach the server. Check your connection.'],
  welcome: ['Swagat hai!', 'Welcome!'],
  onboardSub: ['Bas 2 sawaal, phir app aapke hisaab se set ho jayega.', 'Two quick questions and the app adapts to you.'],
  nameLabel: ['Aapka naam', 'Your name'],
  iAm: ['Main hoon...', 'I am a...'],
  student: ['Student', 'Student'],
  studentSub: ['School, college ya exam ki tayari', 'School, college or exam prep'],
  pro: ['Professional', 'Professional'],
  proSub: ['Job, business ya freelancing', 'Job, business or freelance'],
  langLabel: ['Bhasha', 'Language'],
  continue: ['Aage badho', 'Continue'],
  roleNote: ['Aap jo chunoge, usi hisaab se examples, timer aur planner badal jayenge. Baad mein Profile se badal sakte ho.', 'Your choice sets the examples, timer and planner. You can change it later in Profile.'],

  // Shell
  back: ['Wapas', 'Back'],
  openProfile: ['Profile kholo', 'Open profile'],
  navHome: ['Aaj', 'Today'],
  navLearn: ['Seekho', 'Learn'],
  navLog: ['Log', 'Log'],
  navFocus: ['Focus', 'Focus'],
  navTools: ['Tools', 'Tools'],
  loading: ['Load ho raha hai…', 'Loading…'],
  saveFailed: ['Save nahi hua. Dobara try karo.', 'Couldn’t save. Please try again.'],
  retry: ['Dobara try karo', 'Try again'],

  // Profile
  profile: ['Profile', 'Profile'],
  account: ['Account', 'Account'],
  roleLabel: ['Main hoon', 'I am a'],
  roleChangeNote: ['Role badalne par examples, timer aur weekly categories badal jaate hain. Aapka bhara data waisa hi rehta hai.', 'Switching role changes the examples, timer and weekly categories. Your saved data stays as it is.'],
  logout: ['Logout', 'Log out'],
  saveName: ['Naam save karo', 'Save name']
} satisfies Record<string, Pair>;

export type Key = keyof typeof S;
