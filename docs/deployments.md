# Atropyle: addresses on X Layer mainnet (chainId 196)

The project's deployer wallet created every address below with `npm run deploy:mainnet` on 22 November 2026: 17 transactions, blocks 76566929 to 76567053, for 0.14 BEM and 0.00407 OKB. Machine-readable copy: [`deployments/xlayer.json`](../deployments/xlayer.json), written by `npm run deployment:write` (read-only chain reads, through two independent RPC operators).

Check it again with one read-only command (`npx -y atropyle@0.2.0 verify`, or from a checkout: `node packages/cli/dist/bin.js verify`). Result when this file was written, at block 76567369: P1-P8 hold on all 67,108,864 combinations, the netlists of all three circuits match the source in `circuits/`, the beacon is frozen, and the two RPC operators agree. Check with Foundry: `XLAYER_FORK_RPC=https://rpc.xlayer.tech forge test --match-contract ForkTest -vv` with the environment variables of `contracts/broadcast/atropyle-deploy/196/exports.env` (10 PASS, 1 SKIP, which is `test_tapeoutBudget`, as designed).

| Component | Value | Transaction |
|---|---|---|
| Deployer | [`0xC0a61674Fa1caAd04500073ea94Ec9006D7A2375`](https://www.oklink.com/xlayer/address/0xC0a61674Fa1caAd04500073ea94Ec9006D7A2375) | |
| Processor `ATRO` (Circuits) | [`0x523db7bacD35a6EFc384367D66AEC1CBA07a4A05`](https://www.oklink.com/xlayer/address/0x523db7bacD35a6EFc384367D66AEC1CBA07a4A05) | [`createCPU`](https://www.oklink.com/xlayer/tx/0xc7b23c69e2489d22656035afc127eb0e5baab5fe67657a02d8245977d9dd3978) |
| Transistors of `ATRO` | [`0x9d3Cf72bf9d080689bf97d54FF00758A7597caAc`](https://www.oklink.com/xlayer/address/0x9d3Cf72bf9d080689bf97d54FF00758A7597caAc) | |
| Circuits beacon (frozen) | `0xf70d1ed4f62CF3780157B0b421b7E2F45bD0991C` | |
| Circuit `KofN5` | id 1 (8 in, 1 out, 41 gates) | [`tapeout`](https://www.oklink.com/xlayer/tx/0xd0d34990ea061bd1d0a5296bb2a9ea6db8e6dcd0314ab3db57005926719d97c2) |
| Circuit `Ge4` | id 2 (8 in, 1 out, 25 gates) | [`tapeout`](https://www.oklink.com/xlayer/tx/0x59ef44370f1c29a6e548285bf15714fe987d1654636b32724acd79f617fd187a) |
| Circuit `AtropylePolicy v1` | id 3 (23 in, 3 out, 3 state bits, 199 gates) | [`tapeout`](https://www.oklink.com/xlayer/tx/0xff066290337ec07a39159ce060e69cbe0cb681d82f775cf39c8d530a6caa1afd) |
| `AtropyleVault` (implementation) | [`0x96Ea6249e14F5F62ab87A5D76800B1C564c4d881`](https://www.oklink.com/xlayer/address/0x96Ea6249e14F5F62ab87A5D76800B1C564c4d881) | [create](https://www.oklink.com/xlayer/tx/0xb6f292f79f6e79591e64c990fe8d9448c378f7d6fcea7a70e2df8d24449666b0) |
| `AtropyleFactory` | [`0x7eCbBECA8F90A868A12aF48B766264bf9c87a651`](https://www.oklink.com/xlayer/address/0x7eCbBECA8F90A868A12aF48B766264bf9c87a651) | [create](https://www.oklink.com/xlayer/tx/0xb4e4c9723a64903677d6292b11ee47d4d11298bc085f88c4fc7e7f1e3674b372) |
| Treasury | [`0x990221559B7EB3516204dc73535d6581391cFAa4`](https://www.oklink.com/xlayer/address/0x990221559B7EB3516204dc73535d6581391cFAa4) | |
| First Drill vault (no assets attached; released by the keeper on 25 November 2026) | [`0x481F28748959036B48bc6779797228D74f15f4b9`](https://www.oklink.com/xlayer/address/0x481F28748959036B48bc6779797228D74f15f4b9) | [`createVault`](https://www.oklink.com/xlayer/tx/0x237c4446b30a8ff889cd7eabd982452676baa4b6d2b72c6a67c88277e673b717), [`poke`](https://www.oklink.com/xlayer/tx/0x7702346baa6d84172b6b6900037e31f2db95d079760c410c95fa7c8764542e7d) (owner check-in), keeper [`poke`](https://www.oklink.com/xlayer/tx/0xe1623813159e6102039cabb62c65cffd4ba1cd4727b92743a9f7384b0cda1e2b) (alarm, block 76851449) and [`poke`](https://www.oklink.com/xlayer/tx/0xa9d5e273a77ef8ebe8cb05e7d03121fe7aae511c990d4602f0009c294ee690a9) (release, block 76851568) |
| Second Drill vault (owner [`0x8397…Cee0`](https://www.oklink.com/xlayer/address/0x8397ACB429B1461E8f1A2e9F03a127a90c3CCee0), a team wallet; one heir at 100%, 1.1 USDT0 approved; released and paid to the heir by the keeper on 29 November 2026, 5 min 31 s after creation) | [`0xb8BFC1Ba01891AcCfd6b4A4BeC4Eccd542C2F7bD`](https://www.oklink.com/xlayer/address/0xb8BFC1Ba01891AcCfd6b4A4BeC4Eccd542C2F7bD) | [`createVault`](https://www.oklink.com/xlayer/tx/0xdccf6420f167500a48f5925720b9eea8206b0b29a30a41375ecb3b1501bbad62) (block 77144636), owner [`approve`](https://www.oklink.com/xlayer/tx/0x6c4def47b83de3eba5f4bdc471f10d28af4889852b4bee446ce31386a8cc8099) (1,100,000 base units of USDT0, block 77144651), keeper [`poke`](https://www.oklink.com/xlayer/tx/0xc9685d60a00986b62cd2916187e70233a0f7c1175ce5cbb2a4e85ded00454bcc) (alarm, block 77144787) and [`distribute`](https://www.oklink.com/xlayer/tx/0x1670204020064e6141dd6fb69bc29ba649c77b4d8f05b1d59b45095160995357) (release and payment, block 77144967) |

The factory's vault creation fee: 1.99 (for the first 100 paid vaults), then 9.90 USDT0, USDC or USDG, sent straight to the treasury. A Drill vault is free.

`step` gas measured on the deployed contracts (ForkTest, mainnet fork): 624406. A full Drill lifecycle (create, approve, poke, two attestDeath calls, distribute): 3736276 gas.

The source is not verified on OKLink yet: that step needs the maintainer's `OKLINK_API_KEY` (commands in `contracts/README.md`). There is no builder code yet: `builderCode` in `deployments/xlayer.json` stays `null` until the maintainer has a code and runs `npm run deployment:write -- --builder-code <code>` again.

The other transactions of the five stages (BEM approvals, transistor mints) are in `contracts/broadcast/atropyle-deploy/196/` on the deploy machine (git ignores this folder).

## DeWEB site

The web app is on DeWEB, in the container of a circuit anchored on the `ATRO` processor itself, and an Atropyle vault of the deployer covers that circuit NFT, so the site passes to an heir like any other asset. Machine-readable copy: [`deployments/deweb.json`](../deployments/deweb.json), written by `npm run deweb:site` (read-only chain reads). Published on 2 December 2026: 233 files in 342 transactions, checked at block 77422563 through two RPC operators that agree.

| Component | Value | Transaction |
|---|---|---|
| Anchor circuit `0x00000002000002` (NAND, 1 gate) | id 4 | [`tapeout`](https://www.oklink.com/xlayer/tx/0xf65590c6b9deca53a0daa0c032f79a40c4ff7e0a7e737bebd58bd99002a77008) |
| Container (opened through the opener `0x536adD8F30f03b69f6fbF29d425A816A0dC50106`) | [`0x1460022b6cAC7BEd428eD6E460c2c4cAF8dea383`](https://www.oklink.com/xlayer/address/0x1460022b6cAC7BEd428eD6E460c2c4cAF8dea383) | [`open`](https://www.oklink.com/xlayer/tx/0xae8d5914e95d6b892c6833c87ce26d2765fb47187b79fff0dccdf4a1ae1f4c54) |
| Showcase vault (owner the deployer, covers the anchor circuit NFT) | [`0x1E2138d3b1Aa617669AF47139824A8ed2e6EdF56`](https://www.oklink.com/xlayer/address/0x1E2138d3b1Aa617669AF47139824A8ed2e6EdF56) | [`createVault`](https://www.oklink.com/xlayer/tx/0x152d28c8a8278c3cc4b7a52b883ea9f8ebafd0cfcf98cfcd5d222d138b741850) |
| Canonical name (bound for 120 months, `value = 0`) | `4.2.440.tape` | [`bind`](https://www.oklink.com/xlayer/tx/0x186fb3059e749a1ad4af34a302861e658188dfbc306fa5449f9730537e6456d2) |
| Gateway URL (checks itself in the browser) | https://4-2-440.tapekit.org/ | |
| Gateway URL, compatibility mode (`-open`, the gateway checks on your behalf) | https://4-2-440-open.tapekit.org/ | |
| SiteRegistry | `0xd6EFb7adCc9c83dC4924Ad56f6a8E4e969b9ADB6` | |
| DomainBinding | `0x68809Fd2fb343aA57D0aeB7f33Defe477c9666f9` | |

There is no operator wallet and no key in the repository. The only signer is the deployer wallet (which holds the anchor circuit NFT), through the Foundry keystore `--account atropyle-deployer` on mainnet. Files are published through `npm run deweb:publish -- --emit`, then `forge script script/07_DewebPublish.s.sol`: `--emit` only reads the chain and writes a calls file, and forge signs with the user's keystore. The rehearsal (step 2) sends transactions only to an anvil fork on `127.0.0.1`, never to the real network.

Every `forge`, `cast` and `curl` command below runs in Git Bash. The `npm run` and `node packages/cli/dist/bin.js` commands run at the repository root, and the `forge script` commands run in `contracts/`.

The `forge script` commands of scripts 06 and 07 carry `--evm-version cancun`: the SiteRegistry implementation uses the Cancun opcode `MCOPY`, and `contracts/foundry.toml` compiles for `shanghai` (the bytecode of the deployed Atropyle contracts). Without the flag, forge's local simulation stops every SiteRegistry call (`NotActivated`, or `CallFailed(0, 0x)` in script 07) and sends nothing. The scripts deploy no contract, so the flag changes nothing on chain. forge recompiles once when the flag changes, and again at the next plain `forge build`.

### How the pieces fit

- **The circuit NFT is the key.** A TapeOut processor is the ERC-721 of its own circuits, so the anchor circuit is an NFT of `ATRO` (`0x523db7bacD35a6EFc384367D66AEC1CBA07a4A05`). Its container is the ERC-6551 account `ERC6551Registry(0x000000006551c19487814612e58FE06813775758).account(0xAC4F791353eE9F06e2C50Ae4C34680D28Ea52a57, 0, 196, ATRO, id)`, the address that `opener.accountOf(ATRO, id)` returns. The container's `owner()` is the NFT's holder, and the SiteRegistry lets only that holder change the container's files: whoever holds the circuit NFT controls the container (ERC-6551), and so the site in it.
- **The vault holds an approval, not the NFT.** The showcase vault lists the circuit as an ERC-721 asset, and the deployer approves the vault for that one token (`approve(vault, id)`, which is what `prepare` prints for an ERC-721). The NFT stays in the deployer's wallet, the deployer keeps editing the site, and the approval gives the vault no power over the container (`isValidSigner(vault)` is `0x00000000`). Only after a release does `distribute()` move the NFT to the heir, and with it the container and the site.
- **The name.** `ATRO` is processor index 440 in the TapeOut factory, so the canonical name is `<id>.2.440.tape` and the gateway `https://<id>-2-440.tapekit.org/`.

### Runbook

Steps marked [USER] run in the maintainer's own terminal, with the deployer keystore. Steps marked [CLAUDE] only read the chain or send to a local anvil fork, so an agent can run them. After every [USER] step, the user sends Claude the hash of each transaction, and Claude runs the read-only checks of that step before the user goes on.

Precondition: Plan 1 is deployed on mainnet, and the two public addresses `DEPLOYER` and `ATRO_CPU` are in the table at the top of this file.

Each code block is its own shell session; run the whole block. Shell variables do not carry over to the next block, so every block `export`s the variables it needs (`<...>` is a value you fill in).

The order matters: the showcase vault (step 4) comes before the site identity is recorded (step 5), so that the one publish (step 6) already carries the footer line and the `/proof/` section about the site's own succession.

#### 1. [CLAUDE] Pre-check, read-only on mainnet (after the mainnet deployment)

```bash
export RPC=https://rpc.xlayer.tech
export DEPLOYER=<deployer address> ATRO_CPU=<ATRO address>
export FACTORY=$(node -p "require('./deployments/xlayer.json').factory")
export USDT0=0x779Ded0c9e1022225f8E0630b35a9b54bE713736
cast call 0x536adD8F30f03b69f6fbF29d425A816A0dC50106 "FEE()(uint256)" --rpc-url $RPC
cast call $ATRO_CPU "TAPEOUT_FEE()(uint256)" --rpc-url $RPC
cast call 0x68809Fd2fb343aA57D0aeB7f33Defe477c9666f9 "monthlyFee()(uint256)" --rpc-url $RPC
cast call 0xd6EFb7adCc9c83dC4924Ad56f6a8E4e969b9ADB6 "CHUNK_MAX()(uint256)" --rpc-url $RPC
cast call 0x1f09DAeFA827f02CBb40967cc91b259763760761 "cpuAt(uint256)(address)" 440 --rpc-url $RPC
cast balance $DEPLOYER --rpc-url $RPC --ether
cast call 0x60e62Efa9405d6873C5deaBD4E6CC91c25363952 "balanceOf(address)(uint256)" $DEPLOYER --rpc-url $RPC
cast call $USDT0 "balanceOf(address)(uint256)" $DEPLOYER --rpc-url $RPC
cast call $FACTORY "currentFee(address)(uint256)" $USDT0 --rpc-url $RPC
cast call $FACTORY "predictVault(address,bytes32)(address)" $DEPLOYER $(cast keccak "atropyle.showcase.v1") --rpc-url $RPC
```

Expected:

- `FEE()` = `80000000000000000` (0.08 OKB); `TAPEOUT_FEE()` = `1300000000000000` (0.0013 OKB); `monthlyFee()` = `0`; `CHUNK_MAX()` = `24000`.
- `cpuAt(440)` = `ATRO_CPU`, so the name ends in `.2.440.tape`.
- The deployer's OKB covers the tape-out fee, the 0.08 OKB opener fee, the gas of the publish and some margin: about 0.103 OKB at 0.02 gwei (step 2 has the measured amounts), so at least 0.15 OKB before step 3.
- Enough BEM to mint one NAND: 0.01 BEM (the mint price is 0; the 0.01 BEM is the protocol fee), unless the deployer still has a spare NAND from Plan 1.
- `currentFee(USDT0)` = `1990000` while the factory has created fewer than 100 paid vaults, and the deployer holds at least that much USDT0 before step 4.
- `predictVault` returns the showcase vault's address: the salt is `keccak256("atropyle.showcase.v1")` = `0xc9086a4670d8092e164d492ce41a2441e4ac198fa5e9665ce3f42d033eeacea0`, in the deployer's own namespace of the factory, so the address is known before the vault exists and does not depend on the circuit id.

If a value differs, stop and tell the coordinator before going on.

Result on 1 December 2026 (block 77316916): every value above as expected; the deployer held 0.120933 OKB, 0.10456082 BEM, no NAND and no USDT0; `paidCount()` was 0; `predictVault` returned `0x1E2138d3b1Aa617669AF47139824A8ed2e6EdF56`; the next circuit id on `ATRO` was 4.

#### 2. [CLAUDE] Rehearsal on an anvil fork (after the deployment, before the user's step 3)

This step sends transactions only to an anvil fork on `127.0.0.1` (chain 196, with the `DEPLOYER` account impersonated). It sends nothing to the real network and needs no key. Pick a free loopback port other than 8545 (for example 8546). The exports and `forge` run in the same block.

The rehearsal uses `--emit` plus forge/cast `--unlocked`, because `npm run deweb:publish -- --unlocked` refuses every chain other than 31337, the chain-196 fork included. `rpc.xlayer.tech` answers `eth_getLogs` over at most 100 blocks, which the scripts respect.

Run anvil in a terminal of its own and leave it open (stop it with Ctrl+C in that same terminal, see the cleanup). An agent that runs it in the background bounds it with `timeout`, so it ends on its own:

```bash
timeout 2400 anvil --fork-url https://rpc.xlayer.tech --port 8546
```

The next block runs in another terminal:

```bash
export FORK=http://127.0.0.1:8546
export DEPLOYER=<deployer address> ATRO_CPU=<ATRO address>
cast rpc anvil_impersonateAccount $DEPLOYER --rpc-url $FORK
cd contracts
# pass 1: tape out the anchor circuit
forge script script/06_DewebSite.s.sol --evm-version cancun --rpc-url $FORK --unlocked --sender $DEPLOYER --broadcast --slow
# set DEWEB_TOKEN_ID to the id that pass 1 prints, then pass 2: open the container
export DEWEB_TOKEN_ID=<n>
forge script script/06_DewebSite.s.sol --evm-version cancun --rpc-url $FORK --unlocked --sender $DEPLOYER --broadcast --slow
cd ..
```

Pass 2 prints `export DEWEB_CONTAINER=<address>`; that value is used only by the bind step below (the later blocks export it again themselves).

Write the fork's site identity to a temporary file (leaving `deployments/` alone), build, and plan:

```bash
export FORK=http://127.0.0.1:8546
export ATRO_CPU=<ATRO address> DEWEB_TOKEN_ID=<n>
npm run deweb:site -- --cpu $ATRO_CPU --token-id $DEWEB_TOKEN_ID --rpc $FORK --out site-dist/deweb-fork.json
npm run site:build -- --target deweb --no-docs
npm run deweb:publish -- --emit contracts/deweb-calls/fork.json --rpc $FORK --site site-dist/deweb-fork.json
```

`--emit` prints the keccak256 of the file and two commands (the `show()` check and the broadcast). Run them on the fork: in the broadcast command, replace `--account atropyle-deployer` with `--unlocked --sender $DEPLOYER`, and use `--rpc-url $FORK` for both commands.

```bash
export FORK=http://127.0.0.1:8546
export DEPLOYER=<deployer address>
cd contracts
DEWEB_CALLS=deweb-calls/fork.json forge script script/07_DewebPublish.s.sol --evm-version cancun --sig 'show()' --rpc-url $FORK
DEWEB_CALLS=deweb-calls/fork.json DEWEB_KECCAK=0x<hash> forge script script/07_DewebPublish.s.sol --evm-version cancun --rpc-url $FORK --unlocked --sender $DEPLOYER --broadcast --slow
cd ..
```

If `--emit` splits the site into several parts (each file holds at most 1 MB of data): after each broadcast, delete that part's file, run `--emit` again for the next part, and repeat until the dry run reports nothing left. Then bind and check:

```bash
export FORK=http://127.0.0.1:8546
export DEPLOYER=<deployer address> DEWEB_CONTAINER=<the fork's container address>
export DEWEB_NAME=$(node -p "require('./site-dist/deweb-fork.json').name")
cast send 0x68809Fd2fb343aA57D0aeB7f33Defe477c9666f9 "bind(string,address,uint256)" "$DEWEB_NAME" $DEWEB_CONTAINER 120 --value 0 --from $DEPLOYER --unlocked --rpc-url $FORK
cast call 0x68809Fd2fb343aA57D0aeB7f33Defe477c9666f9 "isLive(string,address)(bool)" "$DEWEB_NAME" $DEWEB_CONTAINER --rpc-url $FORK
cast call 0xd6EFb7adCc9c83dC4924Ad56f6a8E4e969b9ADB6 "fallbackPath(address)(string)" $DEWEB_CONTAINER --rpc-url $FORK
npm run deweb:publish -- --dry-run --rpc $FORK --site site-dist/deweb-fork.json
```

Expected: `deweb:site` writes `name` = `<n>.2.440.tape`; `bind` has `status 1 (success)`; `isLive` = `true`; `fallbackPath` = `"404.html"`; the dry run prints `Nothing to publish: the chain already has this site.`

The showcase vault rehearses on the same fork with the commands of step 4, with three changes, so that nothing reads or sends to mainnet:

- `plan check` and `prepare` take `--rpc $FORK` (otherwise they read mainnet, where the fork's circuit does not exist, and `prepare` shows `TOKEN_NOT_HELD` with only two commands);
- each `cast send` that `prepare` prints carries `--rpc-url https://rpc.xlayer.tech` (the deployment's RPC, whatever `--rpc` was): replace it with `--rpc-url $FORK`;
- add `--unlocked` instead of `--account atropyle-deployer`.

The deployer needs 1.99 USDT0 on the fork first: impersonate a wallet that holds USDT0 (the treasury, for example) and send it with `cast send $USDT0 "transfer(address,uint256)" $DEPLOYER 1990000 --from <holder> --unlocked --rpc-url $FORK`.

Cleanup: press Ctrl+C in the terminal that runs anvil (only the anvil of this step; an anvil started with `timeout` ends by itself), then delete the leftovers in the other terminal:

```bash
rm -rf contracts/broadcast/06_DewebSite.s.sol/196 contracts/broadcast/07_DewebPublish.s.sol/196
rm -rf contracts/cache/06_DewebSite.s.sol/196 contracts/cache/07_DewebPublish.s.sol/196
rm -f contracts/deweb-calls/fork*.json site-dist/deweb-fork.json site-dist/showcase.plan.json
(cd contracts && forge build)
```

The fork's two `broadcast/.../196/` folders must be deleted: they are the fork's records, not mainnet's. Left in place, the fork's `run-latest.json` could be mistaken for the mainnet one when the transaction hashes are taken in step 3. The last `forge build` compiles for `shanghai` again. If the rehearsal shows a bug, fix the script before the user runs step 3.

**Result on 1 December 2026** (two forks of X Layer from blocks 77317165 and about 77317990; nothing was sent to mainnet):

| Step | Transactions | Gas | Fees |
|---|---|---|---|
| Pass 1: BEM `approve`, `mint` one NAND, `tapeout` (id 4) | 3 | 46,381 + 100,199 + 204,815 | 0.01 BEM, 0.0013 OKB |
| Pass 2: `open(ATRO, 4)`, container `0x1460022b6cAC7BEd428eD6E460c2c4cAF8dea383` | 1 | 167,256 | 0.08 OKB |
| Publish: 233 files, 4,499,483 bytes, in 5 parts of 79, 74, 59, 100 and 29 calls | 341 | 1,067,805,343 (the dry run estimated 1,078,253,460) | |
| `bind("4.2.440.tape", container, 120)` | 1 | 185,482 | 0 |
| Showcase vault: USDT0 `approve`, `createVault`, `ATRO.approve(vault, 4)` | 3 | 53,365 + 531,936 + 56,340 | 1.99 USDT0 to the treasury |
| **Total from the deployer** | **349** | **1,069,151,117** | **about 0.1027 OKB at 0.02 gwei, fees included** |

After the publish: the dry run printed `Nothing to publish: the chain already has this site.`, `fallbackPath` was `"404.html"`, and the SHA-256 of `index.html` on chain equalled the local file. The vault was `0x1E2138d3b1Aa617669AF47139824A8ed2e6EdF56` (the address `predictVault` gives on mainnet), with `coverage()` `[1]`, `drill()` `false`, `expiresAt` `0`. On the second fork, 90 days of silence and then a 14-day window later, a `poke` (662,472 gas) and a `distribute` (746,212 gas) sent by an unrelated account moved the NFT to the heir: the container's `owner()` became the heir, the heir could write files, the deployer's `putFile` reverted with `NotOwner()`, and the name stayed live.

#### 3. [USER] Top up, tape out and open the container on mainnet

**Top up first.** Send the deployer wallet at least 0.05 OKB more than it held at step 1 (0.03 at the least; the publish in step 6 checks each part against forge's estimate, so keep the margin), and exactly 1.99 USDT0 (`1990000` base units) for the vault fee of step 4. The treasury holds USDT0, and the factory sends the fee straight back to it in `createVault`. [CLAUDE] checks:

```bash
export RPC=https://rpc.xlayer.tech
export DEPLOYER=<deployer address>
cast balance $DEPLOYER --rpc-url $RPC --ether
cast call 0x779Ded0c9e1022225f8E0630b35a9b54bE713736 "balanceOf(address)(uint256)" $DEPLOYER --rpc-url $RPC
```

Expected: at least `0.15` OKB and at least `1990000` USDT0.

Then, in the user's terminal, with the same keystore as Plan 1. The script runs in two passes; the user types the keystore password at the `forge` prompt.

```bash
export DEPLOYER=<deployer address> ATRO_CPU=<ATRO address>
cd contracts
# pass 1: tape out the anchor circuit (run it only ONCE)
forge script script/06_DewebSite.s.sol --evm-version cancun --rpc-url xlayer --account atropyle-deployer --sender $DEPLOYER --broadcast --slow
```

Pass 1 sends three transactions (BEM `approve`, `mint` one NAND, `tapeout`) and prints `export DEWEB_TOKEN_ID=<n>`. That id comes from the simulation (4 on 1 December 2026, unless someone tapes out on `ATRO` first), so [CLAUDE] checks it on chain before the user goes on:

```bash
export RPC=https://rpc.xlayer.tech ATRO_CPU=<ATRO address>
cast receipt <tape-out hash> status --rpc-url $RPC
cast call $ATRO_CPU "ownerOf(uint256)(address)" <n> --rpc-url $RPC
cast call $ATRO_CPU "netlist(uint256)(bytes)" <n> --rpc-url $RPC
```

Expected: `1`; the deployer address; `0x00000002000002`.

**Do not run pass 1 again.** The script cannot detect an anchor circuit that already exists: a second run tapes out one more anchor circuit (0.0013 OKB). If the printed id (from the simulation) turns out wrong, or pass 1 ran twice by mistake, take the real id from the `Transfer` log of `cast receipt <tape-out hash> --rpc-url https://rpc.xlayer.tech`, or from `contracts/broadcast/06_DewebSite.s.sol/196/run-latest.json`, and confirm it with the three reads above. Then:

```bash
export DEPLOYER=<deployer address> ATRO_CPU=<ATRO address>
cd contracts
export DEWEB_TOKEN_ID=<n>
# pass 2: open the container (0.08 OKB)
forge script script/06_DewebSite.s.sol --evm-version cancun --rpc-url xlayer --account atropyle-deployer --sender $DEPLOYER --broadcast --slow
```

Pass 2 refuses to run if the circuit does not belong to `DEPLOYER` or its netlist is not the anchor circuit, and skips `open` if the container already exists. Pass 2 prints `export DEWEB_CONTAINER=<address>` (for id 4: `0x1460022b6cAC7BEd428eD6E460c2c4cAF8dea383`, the ERC-6551 address computed in advance).

After each pass, the user sends Claude the public values it printed (`DEWEB_TOKEN_ID`, `DEWEB_CONTAINER`) and the hash of each transaction (from the `forge` output, or from `contracts/broadcast/06_DewebSite.s.sol/196/run-latest.json`). [CLAUDE] checks pass 2:

```bash
export RPC=https://rpc.xlayer.tech ATRO_CPU=<ATRO address> DEWEB_TOKEN_ID=<n> DEWEB_CONTAINER=<container>
cast receipt <open hash> status --rpc-url $RPC
cast call 0x536adD8F30f03b69f6fbF29d425A816A0dC50106 "isOpened(address,uint256)(bool)" $ATRO_CPU $DEWEB_TOKEN_ID --rpc-url $RPC
cast call 0x536adD8F30f03b69f6fbF29d425A816A0dC50106 "accountOf(address,uint256)(address)" $ATRO_CPU $DEWEB_TOKEN_ID --rpc-url $RPC
cast call 0xd6EFb7adCc9c83dC4924Ad56f6a8E4e969b9ADB6 "isOpenedContainer(address)(bool)" $DEWEB_CONTAINER --rpc-url $RPC
cast call $DEWEB_CONTAINER "owner()(address)" --rpc-url $RPC
```

Expected: `1`; `true`; `DEWEB_CONTAINER`; `true`; the deployer address.

#### 4. [USER] The showcase vault

The vault that hands the circuit NFT, and so the container and the site, to an heir if the deployer goes silent. It is a paid vault (it does not expire) with:

- owner: the deployer;
- one heir at 100%: the treasury `0x990221559B7EB3516204dc73535d6581391cFAa4`, a wallet of the maintainer other than the owner (the maintainer may name another wallet before signing);
- no guardians (`k` = 0) and no recovery;
- check-in every 30 days, the alarm after 3 missed check-ins (90 days of silence), 14 days to cancel;
- one asset: the anchor circuit, `erc721` on `ATRO`, id `DEWEB_TOKEN_ID`, to heir 0;
- the fee, 1.99 USDT0, to the treasury;
- the salt `keccak256("atropyle.showcase.v1")`, so the vault is `0x1E2138d3b1Aa617669AF47139824A8ed2e6EdF56`.

[CLAUDE] writes the plan and prepares the transactions (read-only: `plan check` reads the chain, and `prepare` simulates each step before it prints anything):

```bash
export DEPLOYER=<deployer address> DEWEB_TOKEN_ID=<n>
mkdir -p site-dist
cat > site-dist/showcase.plan.json <<EOF
{
  "version": 1,
  "owner": "$DEPLOYER",
  "drill": false,
  "heirs": [{ "account": "0x990221559B7EB3516204dc73535d6581391cFAa4", "percent": 100 }],
  "guardians": [],
  "k": 0,
  "recoveryEnabled": false,
  "timing": { "period": "30d", "threshold": 3, "window": "14d" },
  "assets": [{ "kind": "erc721", "token": "0x523db7bacD35a6EFc384367D66AEC1CBA07a4A05", "id": "$DEWEB_TOKEN_ID", "heir": 0 }]
}
EOF
node packages/cli/dist/bin.js plan check site-dist/showcase.plan.json
node packages/cli/dist/bin.js prepare create-vault site-dist/showcase.plan.json --format cast --fee-token 0x779Ded0c9e1022225f8E0630b35a9b54bE713736 --salt 0xc9086a4670d8092e164d492ce41a2441e4ac198fa5e9665ce3f42d033eeacea0
```

Expected: `plan check` reports no issue and the owner holding the circuit; `prepare` names the vault `0x1E2138d3b1Aa617669AF47139824A8ed2e6EdF56`, shows the warning `NO_GUARDIANS`, and prints three `cast send` commands, each with `--from <deployer> --chain 196 --rpc-url https://rpc.xlayer.tech` and no signer:

1. `cast send 0x779Ded0c9e1022225f8E0630b35a9b54bE713736 0x095ea7b3…`: approve the factory for the 1.99 USDT0 fee (53,365 gas on the fork);
2. `cast send 0x7eCbBECA8F90A868A12aF48B766264bf9c87a651 0xdc350bf8…`: `createVault` (531,936 gas on the fork);
3. `cast send 0x523db7bacD35a6EFc384367D66AEC1CBA07a4A05 0x095ea7b3…`: approve the vault for the circuit NFT, that one token only (56,340 gas on the fork).

If `prepare` shows `TOKEN_NOT_HELD` and only two commands, the deployer does not hold the circuit: stop and check step 3. If a step is blocked in simulation, nothing is printed to sign; fix the cause (usually the USDT0 top-up) and prepare again.

[USER] runs the three commands in that order, each with `--account atropyle-deployer` added at the end, and waits for `status 1 (success)` before the next one. The user sends Claude the three hashes. [CLAUDE] checks:

```bash
export RPC=https://rpc.xlayer.tech VAULT=0x1E2138d3b1Aa617669AF47139824A8ed2e6EdF56 DEWEB_TOKEN_ID=<n>
export FACTORY=$(node -p "require('./deployments/xlayer.json').factory")
cast receipt <USDT0 approve hash> status --rpc-url $RPC
cast receipt <createVault hash> status --rpc-url $RPC
cast receipt <ATRO approve hash> status --rpc-url $RPC
cast call $FACTORY "isVault(address)(bool)" $VAULT --rpc-url $RPC
cast call $VAULT "drill()(bool)" --rpc-url $RPC
cast call $VAULT "coverage()(uint256[])" --rpc-url $RPC
cast call 0x523db7bacD35a6EFc384367D66AEC1CBA07a4A05 "ownerOf(uint256)(address)" $DEWEB_TOKEN_ID --rpc-url $RPC
cast call 0x523db7bacD35a6EFc384367D66AEC1CBA07a4A05 "getApproved(uint256)(address)" $DEWEB_TOKEN_ID --rpc-url $RPC
node packages/cli/dist/bin.js status $VAULT
node packages/cli/dist/bin.js verify --vault $VAULT
```

Expected: `1` for each of the three receipts; `isVault` `true`; `drill` `false`; `coverage` `[1]`; the NFT's owner is still the deployer and `getApproved` is the vault; `status` says the vault is active; `verify --vault` exits 0. Fill in the vault's cell of the table above with its `createVault` hash.

#### 5. [CLAUDE] Record the site identity, plan the publish

With `DEWEB_TOKEN_ID` and `DEWEB_CONTAINER` from step 3 and the vault of step 4:

```bash
export RPC=https://rpc.xlayer.tech
export ATRO_CPU=$(node -p "require('./deployments/xlayer.json').cpu")
export DEWEB_TOKEN_ID=<n sent by the user>
cast receipt <tape-out hash> --rpc-url $RPC      # check every hash the user sent: status 1 (success)
cast receipt <open hash> --rpc-url $RPC
npm run deweb:site -- --cpu $ATRO_CPU --token-id $DEWEB_TOKEN_ID --showcase-vault 0x1E2138d3b1Aa617669AF47139824A8ed2e6EdF56
node -e "JSON.parse(require('fs').readFileSync('deployments/deweb.json','utf8'))"
export DEWEB_NAME=$(node -p "require('./deployments/deweb.json').name")
BC=$(node -p "require('./deployments/xlayer.json').builderCode ?? ''")
FACTORY=$(node -p "require('./deployments/xlayer.json').factory")
FACTORY_BLOCK=$(node -p "require('./deployments/xlayer.json').factoryBlock")
npm run deployment:write -- ${BC:+--builder-code "$BC"} --factory "$FACTORY" --factory-block "$FACTORY_BLOCK"
npm run build
npm run site:build -- --target deweb
npm run deweb:publish -- --dry-run
```

Expected:

- `deweb:site --showcase-vault` stops unless the factory registered the vault, the vault is neither released nor a Drill, it lists the circuit NFT, and its coverage of the NFT is 1 (the approval is in place). It writes `showcaseVault` into `deployments/deweb.json`; later runs keep it while the container is the same. The same value can come from `DEWEB_SHOWCASE_VAULT`.
- `deployments/deweb.json` parses; `chainId` 196, `container` = the container the user sent in step 3, `name` = `<DEWEB_TOKEN_ID>.2.440.tape`, `gatewayUrl` = `https://<DEWEB_TOKEN_ID>-2-440.tapekit.org/`, `showcaseVault` = `0x1E2138d3b1Aa617669AF47139824A8ed2e6EdF56`. Check it with `node`, not with Biome: `deployments/` is outside Biome's scope.
- `deployments/xlayer.json` keeps `webUrl` = `https://atropyle.xyz/` (Vercel is the main site, spec §10; DeWEB is the 100% on-chain copy; `deployment:write` writes that value when `--web-url` is not given); `builderCode` keeps its old value (if any); `factory` and `factoryBlock` do not change. `--factory` and `--factory-block` come from that same file, because the Plan 1 broadcast file may no longer be on the machine.
- `site:build` prints `… ready for deweb (web only)` while there is no `apps/docs`. If the docs exist but are not clean, the command stops; run it again with `--no-docs` (the docs wait for Plan 6). With `showcaseVault` set, the build carries the footer line and the `/proof/` section; both read the vault after the page is idle and show only when that read confirms it.
- The dry run prints every file as `new`, a total fee line and a recommended top-up line (estimate ×3). Claude sends this OKB amount to the user; the deployer must still hold that amount before step 6. On 1 December 2026 the site needed 341 transactions, about 1.07 billion gas (0.0214 OKB at 0.02 gwei).

**Do not commit these files yet.** The DeWEB build of step 6 reads `deployments/deweb.json` from the working tree, so it needs no commit. The main site builds from `main`, and with `showcaseVault` in `deployments/deweb.json` its footer and `/proof/` name the site's on-chain copy. They show it only when the chain also confirms the copy (files in the container and the name live), so an early commit shows nothing false, but the files go to `main` together, after step 8 has confirmed the publish and the bind.

#### 6. [USER, with CLAUDE] Publish the site

[CLAUDE] writes the calls file (read-only chain reads, sends nothing):

```bash
npm run deweb:publish -- --emit contracts/deweb-calls/site.json
```

`--emit` writes the file, prints its keccak256, then prints two commands to run in `contracts/`. Each file holds at most 1 MB of data, so a large site gives several parts (five on the fork).

[USER], in their own terminal, before typing any password:

1. Run the `show()` check that `--emit` printed. It needs no key, sends nothing, and prints the keccak256 plus one line per call (target, function name, path):
   ```bash
   cd contracts
   DEWEB_CALLS=deweb-calls/site.json forge script script/07_DewebPublish.s.sol --evm-version cancun --sig 'show()' --rpc-url 'https://rpc.xlayer.tech'
   ```
2. Compare that keccak256 with the keccak256 that `--emit` printed, and the `container` line with the container of step 3. If they differ, stop.
3. Still in `contracts/`, run the broadcast command (with `DEWEB_KECCAK`). If the file differs from the one checked, forge stops with `HashMismatch` or `NoExpectedHash` and sends nothing:
   ```bash
   DEWEB_CALLS=deweb-calls/site.json DEWEB_KECCAK=0x<hash> forge script script/07_DewebPublish.s.sol --evm-version cancun --rpc-url 'https://rpc.xlayer.tech' --account atropyle-deployer --broadcast --slow
   ```
4. Delete the file of the part just sent: `rm contracts/deweb-calls/site.json` (from the repository root) or `rm deweb-calls/site.json` (in `contracts/`).

[CLAUDE] runs `npm run deweb:publish -- --dry-run` at the repository root after each part. Expected: `Nothing to publish: the chain already has this site.`, or a plan for the next part. If parts remain, run `--emit` again, then repeat the check and the broadcast for that part. When nothing is left to publish, `--emit` deletes the used files of the same container itself.

If interrupted halfway (network, out of gas): run `--emit` again. Complete files are skipped and partial ones are resumed. Do not broadcast an old part file again: it would cut a file back to its first chunks.

#### 7. [USER] Bind the canonical name

```bash
export DEWEB_NAME=$(node -p "require('./deployments/deweb.json').name")
export DEWEB_CONTAINER=$(node -p "require('./deployments/deweb.json').container")
cast send 0x68809Fd2fb343aA57D0aeB7f33Defe477c9666f9 "bind(string,address,uint256)" "$DEWEB_NAME" $DEWEB_CONTAINER 120 --value 0 --rpc-url https://rpc.xlayer.tech --account atropyle-deployer
```

Expected: `status 1 (success)`. Send the hash to Claude for the table.

#### 8. [CLAUDE] Check the chain and the gateway (read-only)

```bash
export RPC=https://rpc.xlayer.tech
export DEWEB_NAME=$(node -p "require('./deployments/deweb.json').name")
export DEWEB_CONTAINER=$(node -p "require('./deployments/deweb.json').container")
cast receipt <bind hash> --rpc-url $RPC
cast call 0x68809Fd2fb343aA57D0aeB7f33Defe477c9666f9 "isLive(string,address)(bool)" "$DEWEB_NAME" $DEWEB_CONTAINER --rpc-url $RPC
cast call 0x68809Fd2fb343aA57D0aeB7f33Defe477c9666f9 "containerPaidUntil(address)(uint256)" $DEWEB_CONTAINER --rpc-url $RPC
cast call 0xd6EFb7adCc9c83dC4924Ad56f6a8E4e969b9ADB6 "fallbackPath(address)(string)" $DEWEB_CONTAINER --rpc-url $RPC
npm run deweb:publish -- --dry-run
node packages/cli/dist/bin.js inspect-tapeout "$DEWEB_NAME" --files 5
curl -s -D - -o /dev/null "$(node -p "require('./deployments/deweb.json').gatewayUrl.replace('.tapekit.org', '-open.tapekit.org')")"
```

Expected:

- `isLive` = `true`; `containerPaidUntil` about 120 months after the bind; `fallbackPath` = `"404.html"`.
- The dry run prints `Nothing to publish: the chain already has this site.`
- `inspect-tapeout` shows the deployer as the holder of the circuit NFT and as the container's `owner()`, the site's files, and the name live; both operators agree.
- `curl` prints a `200` status line with the headers `x-tape-status: ok`, `x-tape-name: <DEWEB_NAME>`, `x-tape-container: <DEWEB_CONTAINER>`.

Only when all four hold, fill in the cells of the table above from `deployments/deweb.json` (id, container, name, the two URLs; the `-open` URL is `https://<DEWEB_TOKEN_ID>-2-440-open.tapekit.org/`) and the hashes of the tape-out, `open`, `createVault` and `bind` transactions, then commit the files of step 5 with the table:

```bash
git add deployments/deweb.json deployments/xlayer.json packages/sdk/src/deployments/xlayer.ts docs/deployments.md
git commit -m "feat(web): record the DeWEB site identity and its showcase vault"
```

If one item is wrong, keep "—", commit nothing, and tell the user. Once this commit is on `main` and Vercel has built it, the footer of https://atropyle.xyz says "Its on-chain copy is circuit #<n> on ATRO. Atropyle vault 0x1E21…dF56 will hand this circuit's NFT to an heir if the maintainer goes silent; …".

#### 9. [USER] Check in a real browser

Open `gatewayUrl` in Chrome with OKX Wallet, then:

1. The home page shows, with the "Beta — unaudited" banner. Open `/proof/`, press "Run the proof", and wait for the verdict. Then open `/proof/#sabotage=122,stuck1`: the map turns red and the page says "With this gate broken, your heir could claim while you are still checking in."; Reset turns it green again.
2. Press "Connect wallet": OKX Wallet shows in the list (the extension can inject under the site's CSP). If no wallet shows, note the CSP error message in the DevTools Console.
3. Open `/.tape/status` on the same host: it has the "100% on-chain" badge, and the external and off-chain lists are both empty.
4. Open `/vault/#<vault address>` (a real vault address, for example the showcase vault of step 4): the page reads data from the chain.
5. A few seconds after a page has loaded, its footer says "This site is circuit #<n> on ATRO. Atropyle vault 0x1E21…dF56 will hand this circuit's NFT to an heir if the maintainer goes silent; whoever holds the circuit NFT controls the container (ERC-6551). Verify", and "Verify" opens `/vault/` of the showcase vault, with its thread and the circuit among its assets. `/proof/` ends with the section "This site's own succession".
6. In the DevTools Console, run `await window.okxwallet.request({ method: 'wallet_getCapabilities', params: [(await window.okxwallet.request({ method: 'eth_requestAccounts' }))[0], ['0xc4']] })` and send the result to Claude (an open question about EIP-5792 on chain 196).
7. Open the `-open` URL in the OKX App browser on a phone: the page shows and the App's wallet connects.
8. Open `/prof/` on the same host: the 404 page shows (fallback `404.html`) and suggests `/proof/`.

Report the result of each item to Claude. If item 2, 3, 4 or 5 fails, Claude opens an issue and fixes it before the DeWEB link goes into the README or the submission.

#### 10. Publish again once the docs exist (after Plan 6)

Once `apps/docs` exists: [CLAUDE] runs `npm run site:build -- --target deweb`. If it reports the docs are not clean, record the list of errors for Plan 6 and keep the web-only build. If they are clean, redo step 6 (`--emit`, the `show()` check, the broadcast with the user's keystore) and step 8. There is no operator and no key to set up.

#### 11. [USER] Keep the showcase vault alive

The showcase vault is a real vault: if the deployer signs nothing to it for 90 days, anyone (the keeper included) can raise the alarm, and 14 days later the release moves the circuit NFT, and with it the container and the site, to the heir. Any transaction the deployer signs to the vault is a check-in. Check in at least once every 90 days; the first one is due within 90 days of step 4 (about 1 March 2027 for a vault created on 2 December 2026).

[CLAUDE] prepares the check-in (read-only, simulated):

```bash
node packages/cli/dist/bin.js prepare check-in 0x1E2138d3b1Aa617669AF47139824A8ed2e6EdF56 --as <deployer address> --format cast
```

[USER] runs the `cast send` it prints with `--account atropyle-deployer` added at the end. [CLAUDE] checks with `node packages/cli/dist/bin.js status 0x1E2138d3b1Aa617669AF47139824A8ed2e6EdF56`: the vault is active, with its next alarm 90 days after the check-in.

To change the heir, use `prepare set-heirs` the same way. To take the site out of the vault, revoke the approval with `prepare revoke-all`: the footer line and the `/proof/` section then stop showing, because the vault no longer covers the NFT.

If the vault is created only after the site was published, run step 5's `deweb:site --showcase-vault` then, rebuild (`npm run site:build -- --target deweb`) and redo step 6 for the files that changed; Vercel builds from `main`.

## Vercel (production)

[USER] The root `vercel.json` builds the site; nothing else is configured in code. In the Vercel project (repository root as the root directory):

1. Environment variable `NEXT_PUBLIC_API_URL` (Production) = the Functions URL of the backend, `https://<project-ref>.supabase.co/functions/v1`. Without it the hosted features (email alerts, `/join/` sign-up) show their hosted-only state. It never goes into `vercel.json`.
2. Domains: `atropyle.xyz`, with `www.atropyle.xyz` redirecting to it (308). `vercel.json` repeats the redirect.
3. Web Analytics and Speed Insights stay off.
4. A preview deployment of the cutover branch passes these checks before it is promoted: `/`, `/proof/`, `/verify/`, `/join/`, `/#/proof` (redirects to `/proof/`), `/proof` (308 to `/proof/`), `/docs/reference/errors.html#not_owner`, `/docs/schemas/error.json`, `/no-such-page/` (404 page), and the response headers of `/` include the `Content-Security-Policy` of `vercel.json`.

Agents never change the Vercel project settings or the Supabase secrets.
