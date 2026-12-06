# Atropyle

[atropyle.xyz](https://atropyle.xyz/) · [观看短片 (2:45)](https://youtu.be/Yw0WbsHNSS4) · [运行证明](https://atropyle.xyz/proof/) · [X 上的 @atropyle](https://x.com/atropyle) · [English](README.md)

本文是英文 [README](README.md) 的简体中文摘要。两者如有出入，以英文版为准。

**链上永远不会知道你已经离开。**

你的女儿在书桌里找到了那个地址。在区块浏览器上，所有资产都在，一分不差。她可以看一辈子，却永远动不了，因为唯一的私钥随你一起走了。

自托管把私钥交到了我们手里，却没有写下最后一章。Atropyle 来写这一章：一个部署在 X Layer 主网上的遗产继承与钱包恢复金库，自 2026 年 11 月 22 日起上线。错过足够多次签到后，任何人都可以拉响警报，而你只需签到一次就能取消。如果沉默一直持续，你的继承人就会收到你留给他们的资产。如果你丢了私钥，并且事先允许过，你的守护人可以把一切转到你的新钱包。

这类安排通常依赖某个人的承诺：一位保管助记词的律师，或一家必须比你活得更久的公司。Atropyle 依赖的是 X Layer TapeOut 处理器上的 199 个逻辑门：一个谁都改不了的电路，我们自己也改不了。它决定资产何时可以离开，而不决定每人分多少（见下文"限制"）。任何人都可以推动金库进入下一步，所以你的继承人永远不需要我们还在。

这个电路一共只会遇到 67,108,864 种情况。每一种，都不必相信我们的话。

## 无需钱包即可验证

- 打开证明页面 [https://atropyle.xyz/proof/](https://atropyle.xyz/proof/)，点击 "Run the proof"。浏览器会从 X Layer 读取策略电路，并检查全部 67,108,864 种状态与输入的组合。金库页面会对单个金库做同样的检查，例如团队的第一个演练金库 [`/verify/#0x481F…f4b9`](https://atropyle.xyz/verify/#0x481F28748959036B48bc6779797228D74f15f4b9)：它随部署于 2026 年 11 月 22 日创建，不附带任何资产，用来走完从首次签到到释放的全过程，并于 11 月 25 日由 keeper 释放。它的记录任何人都可以读取。
- 或者运行一条只读命令（需要 Node.js 20 或更高版本，不需要 Foundry）：

  ```bash
  npx -y atropyle@0.2.0 verify
  ```

## 它做什么

Atropyle 金库不是保险箱，而是一份为"你再也无法签名的那一天"准备的长期指令：谁收到你的代币和 NFT、各占多少、在什么条件下。你的资产从不转入金库，它们一直留在你自己的钱包里，你可以随时使用、转移或卖出。金库只持有每项资产的授权（approve），你可以用任何钱包撤销。电路决定金库何时（如果会的话）可以使用这些授权。

- **签到。** 所有者选择一个周期（至少 1 天）和 1 到 15 个错过周期的阈值。所有者签名发给金库的任何交易都算一次签到。
- **警报与窗口期。** 所有者错过阈值后，任何人都可以拉响警报。警报会打开一个至少 3 天的窗口期。窗口期内所有者签到一次即可取消，什么都不会转移。
- **继承人。** 最多 5 位继承人，份额以基点表示，合计 100%；最多 20 项资产（ERC-20、ERC-721、ERC-1155）。窗口期结束、金库释放后，每种 ERC-20 按份额分配，每个 NFT 交给指定的继承人。
- **守护人。** 最多 5 位守护人，其中需要 `k` 位同意。`k` 至少为 1 时，只有 `k` 位守护人确认身故，或所有者已沉默 15 个周期，继承人才能在窗口期后收到资产。`k` = 0 时，仅窗口期即可。
- **恢复（可选）。** 如果所有者开启此功能，`k` 位守护人投票给同一个新钱包，就会开启恢复窗口期。如果所有者在窗口期结束前没有签到，一切都会转到那个钱包，用于丢失私钥后转到所有者的新钱包。
- **演练（Drill）。** 免费的练习金库，时间以秒计（至少 60 秒），运行同一个电路，7 天后过期。

## 为什么用电路，而不是 Solidity

五个状态和几条规则，用 Solidity 几十行就能写完。但那样，你的继承人就只能相信我们写对了、测到了关键情况，而那一天你已经无法再解释。我们把规则放进电路，有三个原因：

1. **规则是一个公开的对象，而不是私有函数。** `AtropylePolicy v1` 是处理器 `ATRO` 上的 3 号电路，冻结在一个没有所有者的 beacon 之后。任何合约、钱包或脚本都可以向它提出金库提出的同一个问题：`step(3, state, inputs)` 是一个 `view` 调用。
2. **它小到可以被完整检查。** 测试只覆盖有人想到要写的情况。这个电路有 3 个状态位和 23 个输入位，总共只有 2^26 = 67,108,864 种情况，`verify` 会在终端或浏览器里跑完全部。证明覆盖了决定金库何时释放、释放给继承人还是恢复钱包的每一条规则：在整个输入空间上、针对 X Layer 上已部署的字节。随后处理器本身通过 `eth_call` 回答 64 个抽样情况，每个回答都必须一致。
3. **它把"何时"和"谁得到什么"分开。** 冻结并经过证明的部分只回答一个问题：资产现在能否离开、流向谁？Solidity 负责算术：每种 ERC-20 如何按基点拆分、哪个 NFT 给哪位继承人，由 Foundry 测试覆盖。

## 验证覆盖什么

`atropyle verify` 和证明页面运行同一套 SDK 代码。每次读取都固定在同一个区块，并发送给两个独立的 RPC 运营方；如果它们的回答不同，验证会以 `RPC_DISAGREEMENT` 停止。它检查：

- 工厂合约的 `cpu()` 和 `policyId()` 与 [`deployments/xlayer.json`](deployments/xlayer.json) 一致；
- 处理器是名为 `Atropyle` / `ATRO` 的 TapeOut 处理器，其电路 beacon 已冻结（`owner()` 为零地址）；
- 三个网表的 keccak256 与 [`circuits/`](circuits) 中源码构建出的字节一致；
- 编译后的网表在全部 2^26 = 67,108,864 种组合上满足性质 P1 到 P8；
- 处理器本身的回答与本地模拟器一致（P9）：由种子生成的 64 组向量通过 `eth_call` 发给处理器的 `step()`，每个回答都必须一致；
- 处理器代理及其实现的运行时代码哈希与 SDK 中固定的哈希一致。

## 从不签名的智能体

继承人不应该一连几个月不停地刷新网页，才得知父母已经离开。智能体可以替他们等待，而且完全不需要他们的私钥。

三个智能体可以共同照看同一份遗产，各自使用自己的 Agent Skill，共用同一个 MCP 服务器：

| 智能体   | Skill                                                         | 它做什么                                                                                                         |
| -------- | ------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| 所有者的 | [`atropyle-estate-planning`](skills/atropyle-estate-planning) | 规划继承人、守护人和时间安排，先运行一次演练，再准备金库和每一次签到                                             |
| 守护人的 | [`atropyle-guardian`](skills/atropyle-guardian)               | 先运行 `verify --vault`，再做其他事；只有在守护人通过电话或当面确认之后，才准备身故确认（attestation）或恢复投票 |
| 继承人的 | [`atropyle-heir`](skills/atropyle-heir)                       | 监视金库并验证它，用电路自己的输入解释这次释放，然后为继承人准备任何人都可以调用的 `distribute`                  |

它们都不持有私钥。MCP 服务器和 CLI 中没有任何签名或发送交易的代码：每一次写操作最终都是一笔未签名的交易和一个签名链接，由本人在自己的钱包中签名。

继承人的智能体用 `atropyle_watch_vault`（CLI：`atropyle watch`）来等待。它每隔几秒轮询一次最新区块，并且只读取新区块的日志，所以每次轮询只需一到两次 RPC 调用；截止时间来自金库的时间线，不需要任何调用。它会在金库的下一个事件发生、某个截止时间过去，或最长 10 分钟的超时到达时返回。每次状态变化都附带对应的交易，可以直接交给 `atropyle_explain_decision`；`resume.fromBlock` 让下一次监视恰好从上一次停下的地方开始。

[`packages/mcp/test/integration/watch.test.ts`](packages/mcp/test/integration/watch.test.ts) 在 CI 中用本地开发链完整演示这个故事：所有者创建一个演练金库并签到，继承人的监视依次看到这次签到、警报截止时间在没有任何交易的情况下过去、警报以及释放。随后 `atropyle_explain_decision` 从四个方面确认这次释放，`atropyle_prepare_action` 为继承人准备 `distribute`。该测试中的交易只来自已解锁的 anvil 账户。

`watch` 和 `atropyle_watch_vault` 已包含在 npm 上的 0.2.0 版本中：

```bash
npx -y atropyle@0.2.0 watch <vault> --timeout 5m
```

## 已部署合约

X Layer 主网，chain 196，2026 年 11 月 22 日部署（区块 76566929 至 76567053）。

| 合约                     | 地址                                                                                                                             |
| ------------------------ | -------------------------------------------------------------------------------------------------------------------------------- |
| `AtropyleFactory`        | [`0x7eCbBECA8F90A868A12aF48B766264bf9c87a651`](https://www.oklink.com/xlayer/address/0x7eCbBECA8F90A868A12aF48B766264bf9c87a651) |
| `AtropyleVault` 实现合约 | [`0x96Ea6249e14F5F62ab87A5D76800B1C564c4d881`](https://www.oklink.com/xlayer/address/0x96Ea6249e14F5F62ab87A5D76800B1C564c4d881) |
| TapeOut 处理器 `ATRO`    | [`0x523db7bacD35a6EFc384367D66AEC1CBA07a4A05`](https://www.oklink.com/xlayer/address/0x523db7bacD35a6EFc384367D66AEC1CBA07a4A05) |
| 电路 beacon（已冻结）    | [`0xf70d1ed4f62CF3780157B0b421b7E2F45bD0991C`](https://www.oklink.com/xlayer/address/0xf70d1ed4f62CF3780157B0b421b7E2F45bD0991C) |
| 费用收款地址（treasury） | [`0x990221559B7EB3516204dc73535d6581391cFAa4`](https://www.oklink.com/xlayer/address/0x990221559B7EB3516204dc73535d6581391cFAa4) |

`ATRO` 上的电路：`KofN5` 为 1 号，`Ge4` 为 2 号，`AtropylePolicy v1` 为 3 号。完整列表见 [`docs/deployments.md`](docs/deployments.md)。

## 费用

- **演练：免费。** 只需支付 X Layer 的 gas（OKB）。
- **付费金库：** 工厂创建的付费金库少于 100 个时为 1.99，之后为 9.90，可用 USDT0、USDC 或 USDG 支付。费用在 `createVault` 交易中直接转入费用收款地址（treasury）。两档价格在部署时固定，任何人都无法更改。

## 开发者工具

四个 npm 包，版本 0.2.0：[`@atropyle/circuits`](https://www.npmjs.com/package/@atropyle/circuits)、[`@atropyle/sdk`](https://www.npmjs.com/package/@atropyle/sdk)、[`@atropyle/mcp`](https://www.npmjs.com/package/@atropyle/mcp)（MCP 服务器）和 CLI [`atropyle`](https://www.npmjs.com/package/atropyle)。另有三个 Agent Skill 和一个 Claude Code 插件。它们都不会索要私钥：它们只准备交易，由你在自己的钱包中签名。

```bash
npm install @atropyle/sdk viem                         # SDK
claude mcp add atropyle -- npx -y @atropyle/mcp@0.2.0  # Claude Code 中的 MCP 服务器
npx -y atropyle@0.2.0 verify                           # CLI，只读
```

## 进展

2026 年 11 月 29 日，X Layer 主网上第一次有继承人收到了资产，整个过程没有任何人按下按钮。团队钱包创建了演练金库 [`0xb8BF…F7bD`](https://www.oklink.com/xlayer/address/0xb8BFC1Ba01891AcCfd6b4A4BeC4Eccd542C2F7bD)（签到周期 60 秒，错过 2 次即可报警，窗口期 120 秒，一位继承人占 100%，没有守护人），授权了恰好 1.1 USDT0，然后保持沉默。keeper 在 00:57:03 UTC 拉响 [警报](https://www.oklink.com/xlayer/tx/0xc9685d60a00986b62cd2916187e70233a0f7c1175ce5cbb2a4e85ded00454bcc)，又在 01:00:03 UTC 用 [一笔交易](https://www.oklink.com/xlayer/tx/0x1670204020064e6141dd6fb69bc29ba649c77b4d8f05b1d59b45095160995357) 释放金库并把 1.1 USDT0 付给继承人：距离 [创建金库](https://www.oklink.com/xlayer/tx/0xdccf6420f167500a48f5925720b9eea8206b0b29a30a41375ecb3b1501bbad62) 5 分 31 秒。继承人是团队以外的钱包，从未签过任何交易（nonce 为 0）。最早的两个金库是团队自己的演练金库，计为团队金库。2026 年 12 月 6 日，第一个团队以外的金库也付给了继承人：一位团队以外的所有者在终端里用 CLI（没有用网页）创建了演练金库 [`0x8f30…f662`](https://www.oklink.com/xlayer/address/0x8f3012BD17E4FB46E41b08A04629232C2538f662)，一位继承人占 100%，资产为 WOKB。所有者沉默后，keeper 在 17:55:04 UTC 拉响 [警报](https://www.oklink.com/xlayer/tx/0xcb2ed9b0b032502d8414f89095ada7f3b54820311d798f83eb09852778b6a8a3)，在 17:58:03 UTC 用 [一笔交易](https://www.oklink.com/xlayer/tx/0x1af3e0df2aa33f9ee8c1bb13afa86fe7a0ad9e2b1eddccdfbea053849d5a8c73) 把 0.001 WOKB 付给继承人：距离 [创建金库](https://www.oklink.com/xlayer/tx/0x536ac7443c5456e511bc9bf4aa9b725caf159feb9469ccea7586dbb16de0ae99) 6 分 3 秒。详见英文 [README](README.md#traction)。

## 限制

- **未经审计。** 网站每个页面的页脚都写明了这一点。在让金库获得真实资产的权限之前，请先运行一次演练。
- **合约不可变。** 没有管理员、没有暂停、没有升级。已部署合约中的缺陷无法修补，见 [`SECURITY.md`](SECURITY.md)。
- **不覆盖原生 OKB。** 金库通过授权覆盖 ERC-20、ERC-721 和 ERC-1155。把 OKB 包装成 WOKB（一种 ERC-20）即可被覆盖。
- **电路决定何时，Solidity 决定谁得到什么。** `verify` 证明的是电路；继承人之间的分配由 Solidity 完成，由 Foundry 测试覆盖。
- **覆盖范围是所有者钱包中持有并已授权的资产。** 释放时，金库对每项资产拉取 `min(余额, 授权额度)`。
- **keeper 只是便利。** `poke()` 和 `distribute()` 是无需许可的：任何人都可以从任何钱包调用。

更多细节（属性表、构建日志、链上数据、完整限制列表）见英文 [README](README.md)。

## 许可证

[MIT](LICENSE)。
