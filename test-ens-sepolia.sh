#!/bin/bash
# ENS Resolution Tester for Sepolia
# This script helps diagnose ENS resolution issues

echo "=== Sepolia ENS Resolution Diagnostic ==="
echo ""
echo "Test Address: 0x30e77463369433E6D3d33873C1CCD965ca308440"
echo "Expected ENS: lupa.eth"
echo "Resolver: 0xc8Ac997dd50f1753F3B2f6fa6817ddDd58aF361A"
echo ""

# Create a test script to run with node
cat > /tmp/test-ens.js << 'EOF'
const { createPublicClient, http, sepolia } = require('viem');

async function testENS() {
  console.log("🧪 Testing ENS Resolution on Sepolia...\n");
  
  const testAddress = '0x30e77463369433E6D3d33873C1CCD965ca308440';
  const sepoliaResolver = '0xc8Ac997dd50f1753F3B2f6fa6817ddDd58aF361A';
  
  // Test with multiple RPC endpoints
  const rpcs = [
    { name: 'PublicNode', url: 'https://ethereum-sepolia-rpc.publicnode.com' },
    { name: 'Ankr', url: 'https://rpc.ankr.com/eth_sepolia' },
    { name: '1RPC', url: 'https://1rpc.io/sepolia' },
  ];
  
  for (const rpc of rpcs) {
    console.log(`Testing ${rpc.name} (${rpc.url})...`);
    try {
      const client = createPublicClient({
        chain: sepolia,
        transport: http(rpc.url),
      });
      
      // Test 1: Standard getEnsName
      try {
        const name = await client.getEnsName({ address: testAddress });
        console.log(`  ✅ Standard: ${name || 'null'}`);
      } catch (e) {
        console.log(`  ❌ Standard: ${e.message}`);
      }
      
      // Test 2: With explicit resolver
      try {
        const name = await client.getEnsName({ 
          address: testAddress,
          universalResolverAddress: sepoliaResolver,
        });
        console.log(`  ✅ With Resolver: ${name || 'null'}`);
      } catch (e) {
        console.log(`  ❌ With Resolver: ${e.message}`);
      }
      
    } catch (e) {
      console.log(`  ❌ Connection failed: ${e.message}`);
    }
    console.log("");
  }
}

testENS().catch(console.error);
EOF

echo "To run this diagnostic, you need viem installed:"
echo "npm install viem"
echo ""
echo "Then run:"
echo "node /tmp/test-ens.js"
echo ""
echo "=== Manual Testing Steps ==="
echo ""
echo "1. Go to Sepolia ENS App:"
echo "   https://app.ens.domains/?network=sepolia"
echo ""
echo "2. Search for 'lupa.eth' to verify registration"
echo ""
echo "3. Check if address 0x30e77463369433E6D3d33873C1CCD965ca308440 is the owner"
echo ""
echo "4. If registered, open browser DevTools on your app:"
echo "   - F12 or Ctrl+Shift+I"
echo "   - Go to Console tab"
echo "   - Look for ENS resolution logs with ✅/❌/⚠️ indicators"
echo ""
echo "=== Sepolia Block Explorer Check ==="
echo ""
echo "Resolver Contract: https://sepolia.etherscan.io/address/0xc8Ac997dd50f1753F3B2f6fa6817ddDd58aF361A"
echo ""
echo "ENS Registry: https://sepolia.etherscan.io/address/0x00000000000C2E074eC69A0dFb2997BA6C7d2e1e"
echo ""
echo "=== Troubleshooting Checklist ==="
echo ""
echo "[ ] 1. lupa.eth is registered on Sepolia ENS App"
echo "[ ] 2. Owner is 0x30e77463369433E6D3d33873C1CCD965ca308440"
echo "[ ] 3. Resolver is set (check on ENS app)"
echo "[ ] 4. Records are configured (especially reverse record)"
echo "[ ] 5. Browser console shows ENS logs when loading /apply"
echo "[ ] 6. RPC endpoint is responding (not rate limited)"
echo "[ ] 7. Sepolia network is selected in wallet"
echo ""
echo "=== If Still Not Working ==="
echo ""
echo "Try these alternatives:"
echo ""
echo "1. Register ENS on mainnet instead (may be more stable)"
echo "2. Use a different wallet with an existing ENS name"
echo "3. Try with a simple named instead (e.g., 'test.eth')"
echo "4. Wait a few minutes and refresh (resolver may be caching)"
echo ""
