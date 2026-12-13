const {test}=require('node:test'),a=require('node:assert/strict'),{audit}=require('../scripts/release-audit');
test('coordinated release data bundle and embedded pages match',()=>{const r=audit();a.equal(r.checks.pages,5);a.equal(r.checks.hsp80,900);a.equal(r.checks.first80,'2028-01');a.ok(Object.values(r.sha256).every(h=>/^[a-f0-9]{64}$/.test(h)))});
