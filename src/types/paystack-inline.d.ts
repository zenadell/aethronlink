declare module "@paystack/inline-js" {
  type Txn = { reference: string; trans?: string; status?: string; message?: string };
  export default class PaystackPop {
    resumeTransaction(accessCode: string, callbacks?: { onSuccess?: (t: Txn) => void; onCancel?: () => void; onLoad?: () => void; onError?: (e: { message?: string }) => void }): void;
  }
}
