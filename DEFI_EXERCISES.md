# DeFi Hands-on Exercises

Through these exercises, you will truly understand the core principles of DeFi!

---

## Exercise 1: Manual Calculation of the Constant Product Formula

### Scenario
A DEX pool contains:
- 1000 ETH
- 2,000,000 USDT
- k = 1000 x 2,000,000 = 2,000,000,000

### Questions

**1.1** What is the current price of 1 ETH in USDT?
```
Answer: ___2000____ USDT
```

**1.2** Alice wants to swap 100 ETH for USDT. How much USDT will she receive? (Ignoring fees)
```
Hint: Use the formula amountOut = reserveOut * amountIn / (reserveIn + amountIn)

Calculation:
amountOut = 2,000,000 * 100 / (1000 + 100)
         = _________

Answer: ______181,818.18181818___ USDT
```

**1.3** After the trade, what is the new price of 1 ETH?
```
New reserves: ETH = __1100___, USDT = ___181,818.18181818___
New price: 1 ETH = __165289__ USDT
```

**1.4** What was Alice's actual execution price?
```
Actual price = USDT received / ETH paid
             = ___181,818.18181818___ / 100
             = ____181,8.1818181818_____ USDT/ETH

Compared to the initial price, what is the slippage?
Slippage = (Initial price - Actual price) / Initial price * 100%
         = _____9.1_____%
```

### Answers
<details>
<summary>Click to view answers</summary>

**1.1** 2000 USDT (2,000,000 / 1000)

**1.2**
```
amountOut = 2,000,000 * 100 / 1100
         = 181,818.18 USDT
```

**1.3**
```
New reserves: 1100 ETH, 1,818,181.82 USDT
New price: 1 ETH = 1652.89 USDT
```

**1.4**
```
Actual price = 181,818.18 / 100 = 1818.18 USDT/ETH
Slippage = (2000 - 1818.18) / 2000 * 100% = 9.09%
```

**Key takeaways:**
- The larger the trade, the greater the slippage
- Buying pushes the price up, selling pushes the price down
- This is the automatic adjustment mechanism of AMM

</details>

---

## Exercise 2: Understanding Fees

### Scenario
Same pool: 1000 ETH : 2,000,000 USDT

Uniswap V2 charges a **0.3%** fee

### Questions

**2.1** Alice swaps 100 ETH for USDT. After deducting the fee, how much ETH is actually used for the swap?
```
Fee = 100 * 0.3% = ___0.3______
Actually used for swap = 100 - ___3______ = __997_______
```

**2.2** Calculate the output using the Uniswap formula:
```solidity
amountInWithFee = amountIn * 997
amountOut = (amountInWithFee * reserveOut) / (reserveIn * 1000 + amountInWithFee)
```

```
amountInWithFee = 100 * 997 = _____99700____
amountOut = (_____99700____ * 2,000,000) / (1000 * 1000 + _____99700____)
         = _____199.3____
```

**2.3** Compared to no fee, how much less USDT did Alice receive?
```
Without fee: 181,818.18 USDT
With fee: ___1992___ USDT
Difference: __181,818.18_-_181,322.17877603_ = 496___ USDT
```

**2.4** Where does this fee go?
```
A. To the Uniswap team
B. To the liquidity providers
C. Burned
D. To the miners

Answer: ______b___
```

### Answers
<details>
<summary>Click to view answers</summary>

**2.1**
```
Fee = 0.3 ETH
Actually used for swap = 99.7 ETH
```

**2.2**
```
amountInWithFee = 99,700
amountOut = (99,700 * 2,000,000) / (1,000,000 + 99,700)
         = 181,272.73 USDT
```

**2.3**
```
Difference = 181,818.18 - 181,272.73 = 545.45 USDT
```

**2.4** **B. To the liquidity providers**

Fees remain in the pool, increasing the k value, allowing LPs to receive more tokens when they remove liquidity.

</details>

---

## Exercise 3: Liquidity Provision Calculation

### Scenario
A pool currently has:
- 500 ETH
- 1,000,000 USDT
- Total LP Tokens: 22,360.68

### Questions

**3.1** Bob wants to add liquidity. He deposits 50 ETH. How much USDT does he need to deposit?
```
Ratio = USDT reserve / ETH reserve = _____2000____
Required USDT = 50 * _____2000____ = ____100,000_____
```

**3.2** How many LP Tokens will Bob receive?
```
Formula: liquidity = min(
    amountA * totalSupply / reserveA,
    amountB * totalSupply / reserveB
)

liquidity = min(
    50 * 22,360.68 / 500,
    _____100,000____ * 22,360.68 / 1,000,000
)
= min(___2236.068______, ______2236.068___)
= _____2236.068____
```

**3.3** If Bob later removes all his liquidity, how many tokens can he get back? (Assuming no trades occurred in between)
```
ETH = Bob's LP * Total ETH / Total LP = _____50____
USDT = Bob's LP * Total USDT / Total LP = _____100000____
```

**3.4** If the pool earned 10 ETH and 20,000 USDT in fees during this period, how much can Bob get back?
```
New totals: 510 ETH, 1,020,000 USDT

ETH = _____2236.068____ * 510 / ___22,360.68_____ = ____51_____
USDT = ____2236.068_____ * 1,020,000 / __22,360.68_____ = ____102000_____

Bob's earnings:
ETH: ____51_____ - 50 = _____1____
USDT: _____102000____ - 100,000 = ______2000___
```

### Answers
<details>
<summary>Click to view answers</summary>

**3.1**
```
Ratio = 2000
Required USDT = 100,000
```

**3.2**
```
liquidity = min(
    50 * 22,360.68 / 500,
    100,000 * 22,360.68 / 1,000,000
)
= min(2236.07, 2236.07)
= 2236.07 LP Tokens
```

**3.3**
```
ETH = 2236.07 * 500 / 22,360.68 = 50 ETH
USDT = 2236.07 * 1,000,000 / 22,360.68 = 100,000 USDT
```

**3.4**
```
ETH = 2236.07 * 510 / 22,360.68 = 51 ETH
USDT = 2236.07 * 1,020,000 / 22,360.68 = 102,000 USDT

Earnings:
ETH: 1 ETH
USDT: 2,000 USDT
```

This is where LP earnings come from!

</details>

---

## Exercise 4: Impermanent Loss Calculation

### Scenario
Alice has 1 ETH and 2000 USDT (ETH price = 2000 USDT)

She has two choices:
- **Option A**: Hold without doing anything
- **Option B**: Provide liquidity

### Questions

**4.1** If ETH price rises to 4000 USDT, what is the value under each option?

**Option A (Hold):**
```
1 ETH = 4000 USDT
Total value = 4000 + 2000 = ____6000_____ USDT
```

**Option B (LP):**

The pool will auto-rebalance so that:
```
reserveETH * reserveUSDT = k
Price = reserveUSDT / reserveETH = 4000
```

Assuming Alice's share is 100%:
```
Let reserveETH = x
Then reserveUSDT = 4000x
k = x * 4000x = 4000x^2

Initial k = 1 * 2000 = 2000
So 4000x^2 = 2000
x^2 = 0.5
x = 0.707 ETH

reserveUSDT = 4000 * 0.707 = 2828 USDT

Total value = 0.707 * 4000 + 2828 = ___5656______ USDT
```

**4.2** What is the impermanent loss?
```
Impermanent loss = Holding value - LP value
                 = ______6000___ - _____5656____
                 = _____344____ USDT
                 = ____5.7_____%
```

**4.3** What if ETH price drops to 1000 USDT?

**Holding:**
```
Total value = 1000 + 2000 = _____3000____ USDT
```

**LP:**
```
x^2 = 2000 / 1000 = 2
x = 1.414 ETH
reserveUSDT = 1000 * 1.414 = 1414 USDT

Total value = 1.414 * 1000 + 1414 = ______2828___ USDT
```

**Impermanent loss:**
```
= _____3000____ - _____2828____
= ______172___ USDT
= _____5.7____%
```

### Answers
<details>
<summary>Click to view answers</summary>

**4.1**
- Holding: 6000 USDT
- LP: 5656 USDT

**4.2**
```
Impermanent loss = 6000 - 5656 = 344 USDT = 5.73%
```

**4.3**
- Holding: 3000 USDT
- LP: 2828 USDT
- Impermanent loss: 172 USDT = 5.73%

**Key findings:**
- The greater the price deviation, the greater the impermanent loss
- Both price increases and decreases cause impermanent loss
- The same multiple of price deviation results in the same impermanent loss (2x up and 50% down have the same loss)

**Impermanent loss formula:**
```
IL = 2 * sqrt(price_ratio) / (1 + price_ratio) - 1
```

| Price Change | Impermanent Loss |
|-------------|-----------------|
| 1.25x       | 0.6%            |
| 1.5x        | 2.0%            |
| 2x          | 5.7%            |
| 3x          | 13.4%           |
| 4x          | 20.0%           |
| 5x          | 25.5%           |

</details>

---

## Exercise 5: Arbitrage Opportunity Identification

### Scenario
- **Uniswap pool**: 100 ETH : 200,000 USDT (1 ETH = 2000 USDT)
- **Binance price**: 1 ETH = 2100 USDT

### Questions

**5.1** Is there an arbitrage opportunity? How to arbitrage?
```
A. Buy ETH on Uniswap, sell on Binance
B. Buy ETH on Binance, sell on Uniswap
C. No arbitrage opportunity exists

Answer: _____A____
```

**5.2** If you use 10,000 USDT to arbitrage, how much can you earn? (Ignoring fees)

**Step 1: Buy ETH on Uniswap**
```
amountOut = 100 * 10,000 / (200,000 + 10,000)
         = _____4.76____ ETH
```

**Step 2: Sell ETH on Binance**
```
USDT received = ____4.76_____ * 2100 = ____9,996_____ USDT
```

**Profit:**
```
Profit = _____9,996____ - 10,000 = ____-4_____ USDT
```

**5.3** What is the Uniswap price after arbitrage?
```
New reserves: ETH = ______95.24___, USDT = ____210000_____
New price: 1 ETH = _____2205____ USDT
```

**5.4** What effect does arbitrage have on the market?
```
Answer: _________________________________
```

### Answers
<details>
<summary>Click to view answers</summary>

**5.1** A. Buy ETH on Uniswap (cheaper), sell on Binance (more expensive)

**5.2**
```
Buy: 10,000 / 210,000 * 100 = 4.76 ETH
Sell: 4.76 * 2100 = 9,996 USDT

Wait, lost money?!
```

**Where's the problem?**

Need to consider slippage! Correct calculation:
```
amountOut = 100 * 10,000 / (200,000 + 10,000) = 4.76 ETH
Sell on Binance: 4.76 * 2100 = 9,996 USDT

Actually lost 4 USDT (and that's before fees)
```

**5.3**
```
New reserves: 95.24 ETH, 210,000 USDT
New price: 1 ETH = 2205 USDT
```

**5.4**
Arbitrage will:
- Push up the Uniswap price
- Push down the Binance price
- Eventually make prices converge across both markets
- This is the **price discovery mechanism**

**Real arbitrage:**
Need to find opportunities where the price difference is large enough to cover:
- Slippage losses
- Trading fees (on both sides)
- Gas fees
- Time cost

</details>

---

## Exercise 6: Coding Practice

### Tasks
Modify `SimpleDEX.sol` to add the following features:

**6.1** Add a function that calculates the output for a given input (including fees)
```solidity
function calculateSwapOutput(
    uint256 amountIn,
    address tokenIn
) external view returns (uint256 amountOut) {
    // Your code here
}
```

**6.2** Add a function that calculates how much input is needed to get a specific output
```solidity
function calculateSwapInput(
    uint256 amountOut,
    address tokenOut
) external view returns (uint256 amountIn) {
    // Hint: Reverse-engineer the constant product formula
    // (x + dx) * (y - dy) = x * y
    // dx = x * dy / (y - dy)
}
```

**6.3** Add a function that returns the current k value
```solidity
function getK() external view returns (uint256) {
    // Your code here
}
```

**6.4** Add an event that records the price after each trade
```solidity
event PriceUpdate(
    uint256 priceAPerB,
    uint256 priceBPerA,
    uint256 timestamp
);
```

### Test Your Code
```bash
npx hardhat test test/14_SimpleDEX.test.js
```

---

## Exercise 7: Security Analysis

### Scenario
Here are some potential attack scenarios. Analyze whether they are feasible:

**7.1** Flash Loan Attack
```
Attacker:
1. Borrow 1000 ETH (flash loan)
2. Buy a large amount of a token on the DEX, pushing up its price
3. Sell at the inflated price on another platform
4. Repay the loan

Is this attack feasible? Why?
Answer: _________________________________
```

**7.2** Sandwich Attack
```
Attacker sees a user's large transaction:
1. Front-run: Buy first
2. User's transaction executes (pushes up price)
3. Back-run: Sell for profit

How to defend?
Answer: _________________________________
```

**7.3** Reentrancy Attack
```
Attacker in the removeLiquidity callback:
1. Calls removeLiquidity again
2. Repeatedly withdraws before state is updated

How does SimpleDEX defend against this?
Answer: _________________________________
```

### Answers
<details>
<summary>Click to view answers</summary>

**7.1**
Feasible, but:
- Price difference needs to be large enough
- Need to consider slippage
- Need sufficient arbitrage room
- Flash loans have fees

Defense: Use TWAP (Time-Weighted Average Price) instead of spot price

**7.2**
Feasible, this is a type of MEV (Miner Extractable Value)

Defense:
- Set slippage protection (`amountOutMin`)
- Use private transaction pools (Flashbots)
- Split into smaller trades

**7.3**
SimpleDEX uses:
- `nonReentrant` modifier
- CEI pattern (Checks-Effects-Interactions)
- Update state before transferring

So it is safe!

</details>

---

## Challenge Exercises

### Challenge 1: Implement Routing
Create a Router contract that supports multi-hop trading:
```
TKA -> TKB -> TKC
```

### Challenge 2: Implement a Price Oracle
Based on Uniswap V2's TWAP mechanism, implement a price oracle.

### Challenge 3: Implement Concentrated Liquidity
Referencing Uniswap V3, implement a simplified concentrated liquidity DEX.

### Challenge 4: Arbitrage Bot
Write a script that monitors price differences across multiple DEXes and automatically executes arbitrage.

---

## Learning Check

After completing the above exercises, you should be able to:

- Manually calculate the constant product formula
- Understand the causes of slippage
- Calculate LP Token amounts
- Understand impermanent loss
- Identify arbitrage opportunities
- Analyze security vulnerabilities
- Implement basic DEX functionality

If there are parts you still don't understand, go back to `DEFI_LEARNING_GUIDE.md` and review the relevant sections!

---

## Next Steps

1. Run tests, observe actual output
2. Modify parameters, see how results change
3. Attempt the challenge exercises
4. Read Uniswap V2 source code
5. Study other DEXes (Curve, Balancer)

Happy Learning!
