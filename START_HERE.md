# Start Here!

Welcome to the **Solidity Reverse Recursive Learning Project**!

---

## 3 Steps to Start Learning

### Step 1: Install and Test (2 minutes)

```bash
# 1. Install dependencies
npm install

# 2. Compile contracts
npm run compile

# 3. Run tests
npm run test
```

If you see `119 passing`, congratulations!

---

### Step 2: Run the Demo (1 minute)

```bash
node scripts/interact.js
```

This will deploy all contracts and demonstrate their functionality.

---

### Step 3: Start Learning (now!)

Open **[README.md](./README.md)** to begin your learning journey!

---

## Documentation Navigation

Read in order:

1. **[README.md](./README.md)** <- Start here!
   - Understand the project and learning path

2. **[QUICKSTART.md](./QUICKSTART.md)**
   - 5-minute quick start guide

3. **[LEARNING_GUIDE.md](./LEARNING_GUIDE.md)**
   - Detailed learning guide and 3-week plan

4. **[CONCEPTS.md](./CONCEPTS.md)**
   - Look up concepts you don't understand

5. **[EXERCISES.md](./EXERCISES.md)**
   - Complete exercises to reinforce knowledge

---

## Learning Order (Reverse Learning)

**From complex to simple**:

```
Level 6: SimpleDeFi (DeFi Staking Pool) *****
    |
Level 5: SimpleNFT (NFT Contract) ****
    |
Level 4: VotingSystem (Voting System) ****
    |
Level 3: SimpleToken (Token) ***
    |
Level 2: Counter (Counter) **
    |
Level 1: BasicStorage (Basics) *
```

---

## What Should You Do on Day One?

### Morning (1-2 hours)

1. **Run all tests**
```bash
npm run test
```
See what these contracts can do

2. **Run the interactive script**
```bash
node scripts/interact.js
```
Watch the live demo

3. **Read README.md**
Understand the learning path

### Afternoon (2-3 hours)

1. **Start from Level 6**
```bash
# Run DeFi tests
npm run test test/06_SimpleDeFi.test.js

# Read the contract code
# Open contracts/06_SimpleDeFi.sol
```

2. **Record your questions**
- What is `payable`?
- How are rewards calculated?
- What is `mapping`?

3. **Find answers**
- Look them up in CONCEPTS.md
- Go to simpler contracts for answers

---

## Learning Tips

### What You Should Do

1. **Run first, understand later**
   - Don't start by reading code
   - First look at tests to see what they can do
   - Then read the code to understand how they work

2. **Learn with questions in mind**
   - When you see something you don't understand, write it down immediately
   - Go to simpler contracts for answers
   - Once you understand, return to the complex contract

3. **Modify hands-on**
   - Change parameters, observe results
   - Add features, test your understanding
   - Break code, learn from errors

### What You Should NOT Do

1. **Don't start from Level 1**
   - That's the traditional learning method
   - It can be boring
   - You won't know why you're learning it

2. **Don't be afraid of complex code**
   - It's completely normal not to understand at first
   - That's the beauty of reverse learning
   - Having questions makes learning the basics more motivating

3. **Don't just watch without doing**
   - You must run the code
   - You must modify the code
   - You must do the exercises

---

## 3-Week Learning Plan

### Week 1: See the Big Picture
- Day 1-2: Level 6 (DeFi)
- Day 3-4: Level 5 (NFT)
- Day 5-7: Level 4 (Voting)

**Goal**: Know what blockchain can do

### Week 2: Break Down Components
- Day 8-10: Level 3 (Token)
- Day 11-12: Level 2 (Counter)
- Day 13-14: Level 1 (BasicStorage)

**Goal**: Understand fundamental concepts

### Week 3: Integrate Knowledge
- Day 15-17: Re-study Level 6
- Day 18-19: Create your own project
- Day 20-21: Complete exercises

**Goal**: Full mastery

---

## Having Issues?

### Compilation Errors
```bash
npx hardhat clean
npm run compile
```

### Test Failures
```bash
npm run test -- --verbose
```

### Can't Understand the Code
1. Check [CONCEPTS.md](./CONCEPTS.md)
2. Go to simpler contracts for answers
3. Run tests to see actual results

---

## Learning Progress Check

Check off each item as you complete it:

### Day One
- [ ] Install dependencies
- [ ] Run tests (all 119 passing)
- [ ] Run interactive script
- [ ] Read README.md
- [ ] Run Level 6 tests
- [ ] Record at least 5 questions

### Week One
- [ ] Understand DeFi staking process
- [ ] Understand the uniqueness of NFTs
- [ ] Understand the voting system
- [ ] Record all concepts you don't understand

### Week Two
- [ ] Understand how tokens work
- [ ] Master access control
- [ ] Understand the most basic concepts
- [ ] Answer Week One's questions

### Week Three
- [ ] Re-understand Level 6
- [ ] Create your own contract
- [ ] Complete at least 10 exercises
- [ ] Write a learning summary

---

## Ready?

Start now!

1. Make sure tests pass: `npm run test`
2. Open **[README.md](./README.md)**
3. Begin your Web3 learning journey!

---

**Remember**:
- Start from the complex end, don't be afraid
- Learning with questions is more efficient
- Hands-on practice is key to mastery
- Repeated practice builds muscle memory

**Happy learning!**
