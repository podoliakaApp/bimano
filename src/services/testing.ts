import { Capacitor } from '@capacitor/core';

/** Set to false to see the free version (locks and the Pro offer) in test builds. */
const UNLOCK_PRO_WHILE_TESTING = false;

/** Pure rule, see the tests: a store build is never debuggable, so Pro stays paid there. */
export const proUnlockedForTests = (b: { switchOn: boolean; devServer: boolean; debuggable: boolean }) =>
  b.switchOn && (b.devServer || b.debuggable);

/**
 * Everything is open while testing: `npm run dev`, and apps run from Android Studio or Xcode.
 * Capacitor.DEBUG comes from the native side: true only for debuggable builds.
 */
export const TEST_PRO = proUnlockedForTests({
  switchOn: UNLOCK_PRO_WHILE_TESTING,
  devServer: import.meta.env.DEV && import.meta.env.MODE !== 'test',
  debuggable: Capacitor.isNativePlatform() && !!Capacitor.DEBUG,
});
