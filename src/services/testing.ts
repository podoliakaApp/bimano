import { Capacitor } from '@capacitor/core';

/** true = Pro is open in test builds; false = the free version, with locks and the Pro offer. */
const UNLOCK_PRO_WHILE_TESTING = true;

/** Pure rule, see the tests: a store build is never debuggable, so Pro stays paid there. */
export const proUnlockedForTests = (b: { switchOn: boolean; devServer: boolean; debuggable: boolean }) =>
  b.switchOn && (b.devServer || b.debuggable);

/**
 * Everything is open while testing: `npm run dev`, the test page (`npm run build:webtest`, never packed into
 * the phone apps), and apps run from Android Studio or Xcode.
 * Capacitor.DEBUG comes from the native side: true only for debuggable builds.
 */
export const TEST_PRO = proUnlockedForTests({
  switchOn: UNLOCK_PRO_WHILE_TESTING,
  devServer: (import.meta.env.DEV && import.meta.env.MODE !== 'test') || import.meta.env.MODE === 'webtest',
  debuggable: Capacitor.isNativePlatform() && !!Capacitor.DEBUG,
});
