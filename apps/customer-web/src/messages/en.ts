const en = {
  nav: {
    signIn: 'Sign in',
    createAccount: 'Create account',
    myAccount: 'My account',
    home: 'Home',
  },
  hero: {
    eyebrow: 'CafeOS for diners',
    title: 'Your favourite food, a few taps away',
    body: 'CafeOS connects you with restaurants across Pakistan. Create your account today; ordering opens restaurant by restaurant.',
    primary: 'Create your account',
    secondary: 'Sign in',
    signedIn: 'Go to my account',
  },
  how: {
    title: 'How it works',
    subtitle: 'Simple for you, fair for restaurants.',
    steps: {
      choose: {
        title: 'Choose',
        body: 'Find a restaurant near you and browse a menu with real photos and prices.',
      },
      order: {
        title: 'Order',
        body: 'Pick delivery, pickup or dine-in. Add your items and check out in a minute.',
      },
      track: {
        title: 'Track',
        body: 'Follow your order from the kitchen to your door, in English or اردو.',
      },
    },
    note: 'Ordering opens restaurant by restaurant. Create your account now and you will be ready.',
  },
  pay: {
    title: 'Pay the way you already do',
    body: 'Cash on delivery, cash at the counter, or a bank transfer, JazzCash or Easypaisa that the restaurant confirms by hand. No card details are ever collected on CafeOS.',
  },
  owners: {
    title: 'Run a restaurant?',
    body: 'CafeOS gives your restaurant its own dashboard, menu, staff and orders.',
    cta: 'Restaurant sign in',
  },
  safe: {
    title: 'Safe by design',
    body: 'Your account is protected with strong password checks, device management and secure sessions.',
  },
  footer: { rights: '© CafeOS. All rights reserved.' },
  register: {
    title: 'Create your account',
    subtitle: 'It takes less than a minute.',
    name: 'Your name',
    nameRequired: 'Enter your name.',
    email: 'Email address',
    emailInvalid: 'Enter a valid email address.',
    password: 'Choose a password',
    submit: 'Create account',
    haveAccount: 'Already have an account?',
    doneTitle: 'You are all set',
    doneBody: 'Your account is ready. Sign in to continue.',
    brandHeadline: 'Join CafeOS and order from the best restaurants',
  },
} as const;

export default en;
export type CustomerMessages = typeof en;
