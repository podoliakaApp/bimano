import { Capacitor } from '@capacitor/core';
import { Purchases, PURCHASES_ERROR_CODE, type CustomerInfo, type PurchasesPackage } from '@revenuecat/purchases-capacitor';
import { readJson, writeJson } from './storage';

/**
 * "Pro forever": one non-consumable product, sold through RevenueCat (StoreKit 2 / Google Play Billing).
 * Set VITE_RC_IOS_KEY and VITE_RC_ANDROID_KEY (public SDK keys) in .env before a store build.
 * In the browser, purchases are simulated so the flow can be tested; nothing is charged.
 */
export const ENTITLEMENT = 'pro';
export const FALLBACK_PRICE = '$6.99';

export type PurchaseResult = 'purchased' | 'cancelled' | 'pending' | 'failed';
export type RestoreResult = 'restored' | 'nothing' | 'failed';

export interface PurchaseService {
  readonly preview: boolean;
  init(): Promise<boolean>;
  price(): Promise<string>;
  purchase(): Promise<PurchaseResult>;
  restore(): Promise<RestoreResult>;
}

const hasPro = (c: CustomerInfo) => !!c.entitlements.active[ENTITLEMENT];

class RevenueCatService implements PurchaseService {
  readonly preview = false;
  private pkg: PurchasesPackage | null = null;
  constructor(private readonly apiKey: string) {}

  async init() {
    await Purchases.configure({ apiKey: this.apiKey });
    const { customerInfo } = await Purchases.getCustomerInfo();
    return hasPro(customerInfo);
  }

  private async load() {
    if (this.pkg) return this.pkg;
    const o = await Purchases.getOfferings();
    this.pkg = o.current?.lifetime ?? o.current?.availablePackages[0] ?? null;
    return this.pkg;
  }

  async price() {
    try { return (await this.load())?.product.priceString ?? FALLBACK_PRICE; } catch { return FALLBACK_PRICE; }
  }

  async purchase(): Promise<PurchaseResult> {
    try {
      const pkg = await this.load();
      if (!pkg) return 'failed';
      const { customerInfo } = await Purchases.purchasePackage({ aPackage: pkg });
      return hasPro(customerInfo) ? 'purchased' : 'pending';
    } catch (e) {
      const code = (e as { code?: string }).code;
      if (code === PURCHASES_ERROR_CODE.PURCHASE_CANCELLED_ERROR) return 'cancelled';
      if (code === PURCHASES_ERROR_CODE.PAYMENT_PENDING_ERROR) return 'pending';
      return 'failed';
    }
  }

  async restore(): Promise<RestoreResult> {
    try {
      const { customerInfo } = await Purchases.restorePurchases();
      return hasPro(customerInfo) ? 'restored' : 'nothing';
    } catch {
      return 'failed';
    }
  }
}

/** Browser preview: remembers a fake purchase locally. Never used in native builds. */
class PreviewService implements PurchaseService {
  readonly preview = true;
  async init() { return readJson('pro.preview', false); }
  async price() { return FALLBACK_PRICE; }
  async purchase(): Promise<PurchaseResult> { await writeJson('pro.preview', true); return 'purchased'; }
  async restore(): Promise<RestoreResult> { return (await readJson('pro.preview', false)) ? 'restored' : 'nothing'; }
}

/** Native build without store keys: Pro cannot be bought, the app says so instead of pretending. */
class UnavailableService implements PurchaseService {
  readonly preview = false;
  async init() { return false; }
  async price() { return FALLBACK_PRICE; }
  async purchase(): Promise<PurchaseResult> { return 'failed'; }
  async restore(): Promise<RestoreResult> { return 'failed'; }
}

export function createPurchaseService(): PurchaseService {
  const platform = Capacitor.getPlatform();
  if (platform === 'web') return new PreviewService();
  const key = platform === 'ios' ? import.meta.env.VITE_RC_IOS_KEY : import.meta.env.VITE_RC_ANDROID_KEY;
  return key ? new RevenueCatService(key) : new UnavailableService();
}
