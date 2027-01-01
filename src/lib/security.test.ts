import test from "node:test";
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { verifyPaystackWebhookSignature } from "@/lib/payments/paystack";

test("verifyPaystackWebhookSignature returns false when secret missing", () => {
  const before = process.env.PAYSTACK_SECRET_KEY;
  delete process.env.PAYSTACK_SECRET_KEY;
  const result = verifyPaystackWebhookSignature('{"event":"charge.success"}', "sig");
  assert.equal(result, false);
  if (before) process.env.PAYSTACK_SECRET_KEY = before;
});

test("verifyPaystackWebhookSignature returns false for invalid signature", () => {
  process.env.PAYSTACK_SECRET_KEY = "test-secret";
  const result = verifyPaystackWebhookSignature('{"event":"charge.success"}', "invalid");
  assert.equal(result, false);
  delete process.env.PAYSTACK_SECRET_KEY;
});

test("verifyPaystackWebhookSignature verifies valid HMAC SHA512", () => {
  process.env.PAYSTACK_SECRET_KEY = "test-secret";
  const payload = '{"event":"charge.success"}';
  const sig = createHmac("sha512", "test-secret").update(payload).digest("hex");
  const result = verifyPaystackWebhookSignature(payload, sig);
  assert.ok(result);
  delete process.env.PAYSTACK_SECRET_KEY;
});
