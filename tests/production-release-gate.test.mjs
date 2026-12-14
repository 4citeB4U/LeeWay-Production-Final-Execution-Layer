/*
LEEWAY HEADER — DO NOT REMOVE
REGION: LEEWAY.PRODUCTION.TESTS
TAG: LEEWAY.PRODUCTION.TESTS.RELEASE_GATE.V1
DISCOVERY_PIPELINE: Voice → Intent → Location → Vertical → Ranking → Render
5WH:
WHAT = Verify PROMOTE_PRODUCTION gate fails closed without independent Veritas, Sovereign Constitution conformance, OS Trust clearance, and SQLite WAL replay protection.
WHY = Guarantee Production Final Execution Layer refuses self-issued Veritas, compromised signing custody, and replay handoffs.
WHO = Creator (The Creator <leonardlee6@outlook.com>) / LeeWay Production & Final Execution Layer.
WHERE = tests/production-release-gate.test.mjs
WHEN = 2026-11-12
HOW = Node 24 built-in test runner against mkdtemp SQLite WAL storage.
LICENSE: MIT
*/

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { CONSTITUTION_SCHEMA_AUTHORITY } from '../scripts/enforce-sovereign-colony-constitution.mjs';
import { evaluateProductionPromotion, openPromotionAuditWalStore } from '../src/production-release-gate.mjs';

const sha = (v) => createHash('sha256').update(v, 'utf8').digest('hex');

function makeValidHandoff(overrides = {}) {
  return {
    action: 'PROMOTE_PRODUCTION',
    sourceRepository: '4citeB4U/LEEWAY-DEVICE-BRIDGE',
    sourceCommitSha: 'a'.repeat(40),
    distributesPublicBinary: true,
    candidateEvidenceReceiptSha256: sha('CANDIDATE-1'),
    veritas: {
      qualified: true,
      issuedBySelf: false,
      authority: '4citeB4U/LEEWAY-VERITAS',
      veritasReceiptSha256: sha('VERITAS-QUALIFIED-1')
    },
    receiptAuthority: {
      admitted: true,
      canonicalReceiptSha256: sha('CANONICAL-RECEIPT-1')
    },
    learningLedger: {
      enforceOrderedLearning: true
    },
    osTrust: {
      externalKeystoreCustody: true,
      noEmbeddedPlaintextSecrets: true,
      securityHoldReleased: true,
      platformTrustStatus: 'CLEARED'
    },
    constitutionEnvelope: {
      schemaAuthority: CONSTITUTION_SCHEMA_AUTHORITY,
      citizen: {
        citizenId: 'CTZ-PROD-GATE-01',
        genesisSeedHash: sha('GENESIS-01'),
        caste: 'ALPHA',
        homeNodeId: 'pc-primary',
        persistenceMode: 'DURABLE_SQLITE_WAL'
      },
      colony: {
        activeWorkers: 1,
        singleSurvivorRegenSupported: true,
        creatorSafeModeBypassPreserved: true
      },
      ouroboros: {
        lane: 'SLOW_LANE',
        phoenixRollbackCeilingMs: 5000
      },
      learning: {
        enforceOrderedLearning: true,
        veritasQualified: true
      },
      foundationFreeze: {
        singleSchemaSource: true,
        noZeroWipeForProtectedDeviceBrain: true,
        receiptStage: 'QUALIFIED_CANONICAL_RECEIPT',
        candidateReceiptVerifiedByVeritas: true
      },
      provability: {
        lawZeroEvidenceLock: true,
        requireEmpiricalReceipt: true
      }
    },
    ...overrides
  };
}

test('PROMOTE_PRODUCTION blocks unverified Veritas, self-issued Veritas, OS security holds, and missing OS clearance', async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'leeway-prod-gate-neg-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const dbPath = path.join(dir, 'prod.sqlite');

  const noVeritas = await evaluateProductionPromotion(
    makeValidHandoff({ veritas: { qualified: false, veritasReceiptSha256: '' } }),
    { dbPath }
  );
  assert.equal(noVeritas.promoted, false);
  assert.ok(noVeritas.blockers.includes('INDEPENDENT_VERITAS_QUALIFICATION_REQUIRED'));

  const selfVeritas = await evaluateProductionPromotion(
    makeValidHandoff({
      veritas: {
        qualified: true,
        issuedBySelf: true,
        authority: 'LeeWay-Production-Final-Execution-Layer',
        veritasReceiptSha256: sha('SELF')
      }
    }),
    { dbPath }
  );
  assert.equal(selfVeritas.promoted, false);
  assert.ok(selfVeritas.blockers.includes('SELF_ISSUED_VERITAS_FORBIDDEN'));

  const holdBinary = await evaluateProductionPromotion(
    makeValidHandoff({
      osTrust: {
        externalKeystoreCustody: false,
        noEmbeddedPlaintextSecrets: true,
        securityHoldReleased: false,
        platformTrustStatus: 'HOLD'
      }
    }),
    { dbPath }
  );
  assert.equal(holdBinary.promoted, false);
  assert.ok(holdBinary.blockers.includes('OS_TRUST_EXTERNAL_KEYSTORE_CUSTODY_REQUIRED'));
  assert.ok(holdBinary.blockers.includes('OS_TRUST_PLATFORM_CLEARANCE_REQUIRED_HOLD_ACTIVE'));
});

test('qualified fixture readback stages a handoff once; it does not deploy', async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'leeway-prod-gate-wal-'));
  let inspectStore;
  t.after(() => {
    try { inspectStore?.close(); } catch {}
    fs.rmSync(dir, { recursive: true, force: true });
  });
  const dbPath = path.join(dir, 'prod-wal.sqlite');

  const handoff = makeValidHandoff();

  // Self-declared qualified booleans and plausible digests must not confer
  // production admission without the ORIGINAL independent provider.
  const unbound = await evaluateProductionPromotion(handoff, { dbPath });
  assert.equal(unbound.promoted, false);
  assert.equal(unbound.handoffAccepted, false);
  assert.ok(unbound.blockers.includes('ORIGINAL_AUTHORITY_READBACK_PROVIDER_UNBOUND'));

  const forged = await evaluateProductionPromotion(handoff, { dbPath, admissionProvider: {
    verifyOriginalCustody: async () => ({
      originalVeritasReadbackVerified: true, originalReceiptAuthorityReadbackVerified: true,
      creatorReleaseGrantVerified: true, sourceCommitSha: 'f'.repeat(40),
      veritasReceiptSha256: handoff.veritas.veritasReceiptSha256,
      canonicalReceiptSha256: handoff.receiptAuthority.canonicalReceiptSha256
    })
  } });
  assert.equal(forged.promoted, false);
  assert.ok(forged.blockers.includes('ORIGINAL_AUTHORITY_READBACK_UNQUALIFIED'));

  // This TEST fixture represents a trusted host provider *interface* only;
  // it is not an independent Veritas, owner grant or deployed Runtime.
  const admissionProvider = {
    verifyOriginalCustody: async (expected) => ({
      originalVeritasReadbackVerified: true,
      originalReceiptAuthorityReadbackVerified: true,
      creatorReleaseGrantVerified: true,
      sourceRepository: expected.sourceRepository,
      candidateEvidenceReceiptSha256: expected.candidateEvidenceReceiptSha256,
      sourceCommitSha: expected.sourceCommitSha,
      veritasReceiptSha256: expected.veritasReceiptSha256,
      canonicalReceiptSha256: expected.canonicalReceiptSha256
    })
  };
  const admitted = await evaluateProductionPromotion(handoff, { dbPath, admissionProvider });
  assert.equal(admitted.promoted, false);
  assert.equal(admitted.handoffAccepted, true);
  assert.equal(admitted.status, 'READY_FOR_PRODUCTION_FABRIC_REVIEW');

  // Reopen WAL store to verify persistent handoff custody and replay block.
  const replay = await evaluateProductionPromotion(handoff, { dbPath, admissionProvider });
  assert.equal(replay.promoted, false);
  assert.ok(replay.blockers.includes('PROMOTION_HANDOFF_REPLAY_REJECTED'));

  inspectStore = openPromotionAuditWalStore(dbPath);
  const persisted = inspectStore.getDecision(admitted.promotionKey);
  assert.equal(persisted.promotion_key, admitted.promotionKey);
  assert.equal(persisted.status, 'READY_FOR_PRODUCTION_FABRIC_REVIEW');
});

const originalReadback = expected => ({
 ...expected,
 originalVeritasReadbackVerified:true,
 originalReceiptAuthorityReadbackVerified:true,
 creatorReleaseGrantVerified:true
});
test('original authority readback must correlate every source and receipt identity', async t=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'release-correlation-'));
 t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
 const dbPath=path.join(dir,'gate.sqlite'), handoff=makeValidHandoff();
 for(const [key,value] of [['sourceRepository','other/repository'],['candidateEvidenceReceiptSha256',sha('different-candidate')]]){
  const result=await evaluateProductionPromotion(handoff,{dbPath,admissionProvider:{verifyOriginalCustody:async expected=>({...originalReadback(expected),[key]:value})}});
  assert.equal(result.handoffAccepted,false,key);
  assert.equal(result.promoted,false);
  assert.ok(result.blockers.includes('ORIGINAL_AUTHORITY_READBACK_UNQUALIFIED'));
 }
});
test('coercible digest and revision arrays are not valid source identities',async t=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'release-typed-'));
 t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
 const handoff=makeValidHandoff();let calls=0;
 const provider={verifyOriginalCustody:async expected=>{calls++;return originalReadback(expected)}};
 for(const patch of [{sourceCommitSha:[handoff.sourceCommitSha]},{candidateEvidenceReceiptSha256:[handoff.candidateEvidenceReceiptSha256]},{veritas:{...handoff.veritas,veritasReceiptSha256:[handoff.veritas.veritasReceiptSha256]}},{receiptAuthority:{...handoff.receiptAuthority,canonicalReceiptSha256:[handoff.receiptAuthority.canonicalReceiptSha256]}}]){
  const result=await evaluateProductionPromotion({...handoff,...patch},{dbPath:path.join(dir,'gate.sqlite'),admissionProvider:provider});
  assert.equal(result.promoted,false);
  assert.notEqual(result.handoffAccepted,true);
 }
 assert.equal(calls,0);
});
test('missing or unavailable original authority holds only dependent release and preserves retry',async t=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'release-recovery-'));
 t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
 const dbPath=path.join(dir,'gate.sqlite'), handoff=makeValidHandoff();
 const missing=await evaluateProductionPromotion(handoff,{dbPath});
 assert.equal(missing.recovery.stage,'DIAGNOSE');
 assert.equal(missing.recovery.scope,'DEPENDENT_RELEASE_ONLY');
 const failed=await evaluateProductionPromotion(handoff,{dbPath,admissionProvider:{verifyOriginalCustody:async()=>{throw Error('fixture provider unavailable')}}});
 assert.equal(failed.recovery.stage,'DIAGNOSE');
 assert.ok(failed.blockers.includes('ORIGINAL_AUTHORITY_READBACK_UNAVAILABLE'));
 assert.equal(failed.promoted,false);
 assert.equal(fs.existsSync(dbPath),false);
 const retry=await evaluateProductionPromotion(handoff,{dbPath,admissionProvider:{verifyOriginalCustody:async expected=>originalReadback(expected)}});
 assert.equal(retry.handoffAccepted,true);
 assert.equal(retry.promoted,false);
});
test('unqualified readback is a repair route, never a release grant',async()=>{
 const result=await evaluateProductionPromotion(makeValidHandoff(),{admissionProvider:{verifyOriginalCustody:async expected=>({...originalReadback(expected),creatorReleaseGrantVerified:false})}});
 assert.equal(result.recovery.stage,'REPAIR');
 assert.equal(result.recovery.scope,'DEPENDENT_RELEASE_ONLY');
 assert.equal(result.promoted,false);
 assert.equal(result.handoffAccepted,false);
});
