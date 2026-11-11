const { test, describe, before } = require('node:test');
const assert = require('node:assert/strict');
const Module = require('module');
const ts = require('typescript');
const path = require('path');

const auth = {
  getAuthUser: (req) => req.auth || null,
  isStaffUser: (user) => !!user && ['SUPER_ADMIN', 'ADMIN', 'SUPPORT'].includes(user.role),
};
const calls = { findOrder: 0, createProof: 0, updateOrder: 0, createHistory: 0, findCart: 0, createCart: 0, findUser: 0, createUser: 0 };
const prisma = {
  order: { findFirst: async () => { calls.findOrder++; return { id: 'order-1', orderNumber: 'ION-1', customerId: 'owner', advanceRequiredNpr: 500, status: 'PENDING_PAYMENT_PROOF' }; }, update: async () => { calls.updateOrder++; } },
  user: { findFirst: async () => { calls.findUser++; return null; }, create: async () => { calls.createUser++; return { id: 'new-customer' }; } },
  paymentProof: { create: async () => { calls.createProof++; return { id: 'proof-1' }; } },
  orderStatusHistory: { create: async () => { calls.createHistory++; } },
  cartItem: {
    findFirst: async () => { calls.findCart++; return null; },
    create: async ({ data }) => { calls.createCart++; return { id: 'cart-1', ...data }; },
    findMany: async () => [],
  },
};

function resetCalls() { Object.keys(calls).forEach((key) => { calls[key] = 0; }); }
function jsonRequest(body, authUser) {
  return { auth: authUser, headers: { get: () => 'application/json' }, json: async () => body, cookies: { get: () => undefined } };
}
function submitProof(body, authUser) {
  return proofPost(jsonRequest(body, authUser), { params: { id: 'order-1' } });
}

let proofPost;
let cartPost;
let adminOrderPost;
before(() => {
  const originalLoad = Module._load;
  Module._load = function(request, parent, isMain) {
    if (request === '@/lib/auth') return auth;
    if (request === '@/lib/prisma') return { prisma };
    if (request === '@/lib/pricing') return { calculateLiveQuote: async () => ({}) };
    if (request === '@/lib/phone') return { normalizePhoneNumber: () => ({ isValid: false }) };
    if (request === '@/lib/google-sheets') return { syncPaymentToSheet: async () => true, updateOrderInSheet: async () => true, syncOrderToSheet: async () => true, syncCustomerToSheet: async () => true };
    if (request === '@/lib/whatsapp') return { buildWhatsAppChatUrl: () => 'https://wa.me/test' };
    return originalLoad.call(this, request, parent, isMain);
  };
  require.extensions['.ts'] = function(mod, filename) {
    const source = require('fs').readFileSync(filename, 'utf8');
    mod._compile(ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true } }).outputText, filename);
  };
  proofPost = require(path.resolve(__dirname, '../src/app/api/orders/[id]/proof/route.ts')).POST;
  cartPost = require(path.resolve(__dirname, '../src/app/api/cart/route.ts')).POST;
  adminOrderPost = require(path.resolve(__dirname, '../src/app/api/admin/orders/route.ts')).POST;
});

describe('Phase 1 route authorization and validation', () => {
  test('payment proof route rejects unauthenticated callers before any order lookup or mutation', async () => {
    resetCalls();
    const response = await submitProof({ transactionReference: 'REF-1' });
    assert.equal(response.status, 401);
    assert.equal(calls.findOrder, 0);
    assert.equal(calls.createProof, 0);
    assert.equal(calls.updateOrder, 0);
    assert.equal(calls.createHistory, 0);
  });

  test('payment proof route permits the owner and explicitly authorized staff, but rejects another customer', async () => {
    resetCalls();
    let response = await submitProof({ transactionReference: 'OWNER-REF' }, { id: 'owner', role: 'CUSTOMER' });
    assert.equal(response.status, 200);
    assert.equal(calls.createProof, 1);

    resetCalls();
    response = await submitProof({ transactionReference: 'OTHER-REF' }, { id: 'other', role: 'CUSTOMER' });
    assert.equal(response.status, 403);
    assert.equal(calls.createProof, 0);
    assert.equal(calls.updateOrder, 0);
    assert.equal(calls.createHistory, 0);

    resetCalls();
    response = await submitProof({ transactionReference: 'STAFF-REF' }, { id: 'staff', role: 'SUPPORT' });
    assert.equal(response.status, 200);
    assert.equal(calls.createProof, 1);
  });

  test('cart route rejects unknown weight before database access and accepts explicit 0.5 kg', async () => {
    resetCalls();
    let response = await cartPost(jsonRequest({ productTitle: 'Item', unitPriceInr: 100 }));
    assert.equal(response.status, 400);
    assert.equal(calls.findCart, 0);
    assert.equal(calls.createCart, 0);

    resetCalls();
    response = await cartPost(jsonRequest({ productTitle: 'Item', unitPriceInr: 100, weightKg: 0.5 }));
    assert.equal(response.status, 200);
    assert.equal(calls.createCart, 1);
  });

  test('admin order route rejects invalid weights before customer lookup or creation', async () => {
    resetCalls();
    const response = await adminOrderPost(jsonRequest({
      customerName: 'New Customer',
      customerEmail: 'new@example.com',
      items: [{ productTitle: 'Item without a verified weight', unitPriceInr: 100 }],
    }, { id: 'staff', role: 'ADMIN' }));

    assert.equal(response.status, 400);
    assert.equal(calls.findUser, 0);
    assert.equal(calls.createUser, 0);
  });
});
