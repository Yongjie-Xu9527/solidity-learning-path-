# Reverse Learning Exercises

These exercises are designed following the reverse learning order, from complex to simple. Each exercise will help you understand the corresponding concepts.

---

## Level 6: SimpleDeFi Exercises

### Exercise 6.1: Understanding the Staking Process
**Objective**: Understand how users stake and earn rewards

**Tasks**:
1. Run tests: `npm run test test/06_SimpleDeFi.test.js`
2. Answer the questions:
   - If a user stakes 10 ETH, how much reward will they earn after 7 days?
   - If the reward rate is 20%, how much will the reward be?
   - Why is the `payable` keyword needed?

**Hint**: Look at the `calculateReward` function

---

### Exercise 6.2: Modifying the Reward Rate
**Objective**: Learn how to modify contract parameters

**Tasks**:
1. Find `rewardRate` in `SimpleDeFi.sol`
2. Change the default value from 10% to 15%
3. Recompile and test
4. Observe the change in rewards

**Code location**: `contracts/06_SimpleDeFi.sol` line 28

---

### Exercise 6.3: Adding a Maximum Stake Limit
**Objective**: Learn to add new features

**Tasks**:
1. Add a state variable `maxStakeAmount`
2. Add a check in the `stake()` function
3. Write tests to verify the feature

**Hint code**:
```solidity
uint256 public maxStakeAmount = 100 ether;

function stake() public payable {
    require(msg.value > 0, "Cannot stake 0 ETH");
    require(msg.value <= maxStakeAmount, "Exceeds max stake amount");
    // ...
}
```

---

### Exercise 6.4: Understanding payable
**Objective**: Understand how to receive and transfer ETH

**Questions**:
1. What happens if you remove `payable` from the `stake()` function?
2. What is `msg.value`?
3. What is the difference between `transfer` and `send`?

**Experiment**:
1. Remove the `payable` keyword
2. Try to compile
3. Observe the error message

---

## Level 5: SimpleNFT Exercises

### Exercise 5.1: Minting Your First NFT
**Objective**: Understand the NFT minting process

**Tasks**:
1. Run tests: `npm run test test/05_SimpleNFT.test.js`
2. Understand how the `mint` function works
3. Answer: Why does each NFT have a unique tokenId?

---

### Exercise 5.2: NFT vs Token
**Objective**: Understand the difference between NFTs and regular tokens

**Comparison table** (fill in the blanks):
| Feature | NFT | Token |
|---------|-----|-------|
| Divisibility | No | Yes |
| Uniqueness | Yes | No |
| Identifier | tokenId | - |
| Balance type | Quantity | Amount |
| Transfer function | transfer(to, tokenId) | transfer(to, amount) |

---

### Exercise 5.3: Adding Batch Minting
**Objective**: Learn batch operations

**Tasks**:
Add a batch minting function:
```solidity
function batchMint(address _to, string[] memory _tokenURIs) public returns (uint256[] memory) {
    // Your code
}
```

**Requirements**:
- Mint multiple NFTs at once
- Return all new tokenIds
- Emit multiple NFTMinted events

---

### Exercise 5.4: Understanding the Approval Mechanism
**Objective**: Understand the difference between approve and setApprovalForAll

**Scenario**:
- Alice owns NFT #1, #2, #3
- She wants to let Bob transfer #1
- She wants to let Charlie transfer all of her NFTs

**Questions**:
1. How should Alice authorize Bob?
2. How should Alice authorize Charlie?
3. What is the difference between these two types of authorization?

---

## Level 4: VotingSystem Exercises

### Exercise 4.1: Creating a Voting Process
**Objective**: Understand the complete voting process

**Tasks**:
1. Run tests: `npm run test test/04_VotingSystem.test.js`
2. Draw a flowchart:
```
Register voter -> Create proposal -> Vote -> Wait for end -> Execute proposal
```

---

### Exercise 4.2: Understanding struct
**Objective**: Learn how to use structs

**Tasks**:
1. Look at the `Proposal` struct definition
2. Answer: Why are structs needed?
3. How many mappings would be needed without struct?

**Think about it**:
```solidity
// Using struct
struct Proposal {
    uint256 id;
    string description;
    uint256 voteCount;
    // ...
}
mapping(uint256 => Proposal) public proposals;

// Without struct (requires multiple mappings)
mapping(uint256 => string) public proposalDescriptions;
mapping(uint256 => uint256) public proposalVoteCounts;
// ...more mappings
```

---

### Exercise 4.3: Adding Voting Weight
**Objective**: Implement token-based voting weight

**Tasks**:
Modify the voting system so that voting weight is based on the number of tokens held by the user

**Hints**:
1. Need to import the SimpleToken contract
2. Modify the `vote()` function
3. Set weight based on token balance

---

### Exercise 4.4: Time Control
**Objective**: Understand time on the blockchain

**Questions**:
1. What is `block.timestamp`?
2. What is its unit?
3. Can miners manipulate it?
4. Why can't it be used to generate random numbers?

**Experiment**:
Use `time.increase()` in tests to fast-forward time and observe the effects.

---

## Level 3: SimpleToken Exercises

### Exercise 3.1: Understanding Token Transfers
**Objective**: Understand how tokens are transferred

**Tasks**:
1. Run tests: `npm run test test/03_SimpleToken.test.js`
2. Draw a transfer flowchart
3. Answer: Why is it necessary to check the balance first?

---

### Exercise 3.2: Deep Dive into the Approval Mechanism
**Objective**: Understand approve and transferFrom

**Scenario**:
Alice has 1000 MTK, and she wants to let a DeFi contract use her 500 MTK

**Steps**:
1. Alice calls `approve(DeFiAddress, 500)`
2. The DeFi contract calls `transferFrom(Alice, Pool, 500)`

**Questions**:
1. Why are two steps needed?
2. If Alice only approved 500, can DeFi transfer 600?
3. How is this mechanism used in DeFi?

---

### Exercise 3.3: Adding a Transfer Fee
**Objective**: Learn to modify transfer logic

**Tasks**:
Modify the `transfer` function to add a 1% fee

**Hint code**:
```solidity
function transfer(address _to, uint256 _amount) public returns (bool) {
    require(balances[msg.sender] >= _amount, "Insufficient balance");

    uint256 fee = _amount / 100;  // 1% fee
    uint256 amountAfterFee = _amount - fee;

    balances[msg.sender] -= _amount;
    balances[_to] += amountAfterFee;
    balances[owner] += fee;  // Fee goes to the owner

    emit Transfer(msg.sender, _to, amountAfterFee);
    return true;
}
```

---

### Exercise 3.4: Understanding mapping
**Objective**: Master the use of mapping

**Questions**:
1. What does `mapping(address => uint256)` mean?
2. How do you access a mapping?
3. How do you modify a mapping?
4. Can you iterate over a mapping?

**Experiment**:
```solidity
mapping(address => uint256) public balances;

// Set
balances[msg.sender] = 100;

// Get
uint256 myBalance = balances[msg.sender];

// Default value
uint256 emptyBalance = balances[address(0)];  // Returns 0
```

---

## Level 2: Counter Exercises

### Exercise 2.1: Understanding Access Control
**Objective**: Learn how to restrict function calls

**Tasks**:
1. Run tests: `npm run test test/02_Counter.test.js`
2. Try calling `reset()` with a non-owner account
3. Observe the error message

---

### Exercise 2.2: Understanding modifier
**Objective**: Learn how modifiers work

**Questions**:
1. What does `_` in `modifier onlyOwner()` mean?
2. What happens if you remove `_`?
3. Can a function have multiple modifiers?

**Experiment**:
```solidity
modifier onlyOwner() {
    require(msg.sender == owner, "Only owner");
    _;  // The function body is executed here
}

// Multiple modifiers
modifier onlyOwner() { require(msg.sender == owner); _; }
modifier whenNotPaused() { require(!paused); _; }

function reset() public onlyOwner whenNotPaused {
    count = 0;
}
```

---

### Exercise 2.3: Adding Multiple Admins
**Objective**: Implement a multi-admin system

**Tasks**:
Modify the Counter contract to support multiple admins

**Hints**:
```solidity
mapping(address => bool) public admins;

modifier onlyAdmin() {
    require(admins[msg.sender], "Only admin");
    _;
}

function addAdmin(address _admin) public onlyAdmin {
    admins[_admin] = true;
}
```

---

### Exercise 2.4: Understanding msg.sender
**Objective**: Understand the caller's address

**Questions**:
1. What is `msg.sender`?
2. When does it change?
3. When a contract calls another contract, who is `msg.sender`?

**Scenario**:
```
User -> ContractA -> ContractB

In ContractB:
- msg.sender = ContractA's address
- tx.origin = User's address
```

---

## Level 1: BasicStorage Exercises

### Exercise 1.1: Your First Smart Contract
**Objective**: Understand the most basic contract

**Tasks**:
1. Run tests: `npm run test test/01_BasicStorage.test.js`
2. Understand what each function does
3. Observe gas consumption

---

### Exercise 1.2: Understanding State Variables
**Objective**: Learn about data storage

**Questions**:
1. Where are state variables stored?
2. Does modifying a state variable require gas?
3. What is the difference between `public` and `private`?

**Experiment**:
```solidity
uint256 public publicNumber;   // Automatically generates getter
uint256 private privateNumber; // No getter

// Can be called directly
contract.publicNumber();

// Cannot be called
contract.privateNumber();  // Error!
```

---

### Exercise 1.3: view vs pure vs Regular Functions
**Objective**: Understand function types

**Fill in the blanks**:
| Function Type | Reads State | Modifies State | Gas (External Call) |
|---------------|-------------|----------------|---------------------|
| view          | Yes         | No             | Free                |
| pure          | No          | No             | Free                |
| Regular       | Yes         | Yes            | Requires payment    |

---

### Exercise 1.4: Adding New Features
**Objective**: Learn to modify contracts

**Tasks**:
Add a new state variable and related functions

**Code**:
```solidity
// Add a boolean variable
bool private isActive;

// Add getter
function getIsActive() public view returns (bool) {
    return isActive;
}

// Add setter
function setIsActive(bool _isActive) public {
    isActive = _isActive;
    emit StatusChanged(_isActive);
}

// Add event
event StatusChanged(bool newStatus);
```

---

### Exercise 1.5: Understanding Events
**Objective**: Learn the purpose of events

**Questions**:
1. Why are events needed?
2. Where are events stored?
3. Can contracts read events?
4. How does the frontend listen for events?

**Comparison**:
```solidity
// Using state variables (expensive)
uint256[] public history;
function addToHistory(uint256 value) public {
    history.push(value);  // Very expensive!
}

// Using events (cheap)
event ValueAdded(uint256 value);
function addValue(uint256 value) public {
    emit ValueAdded(value);  // Cheap!
}
```

---

## Comprehensive Exercises

### Comprehensive Exercise 1: Create a Token Staking System
**Objective**: Combine Level 3 and Level 6

**Tasks**:
Create a system where users can stake tokens (instead of ETH) to earn rewards

**Concepts needed**:
- SimpleToken's transfer logic
- SimpleDeFi's staking logic
- approve and transferFrom

---

### Comprehensive Exercise 2: NFT Voting System
**Objective**: Combine Level 4 and Level 5

**Tasks**:
Create a voting system where only NFT holders can vote

**Concepts needed**:
- SimpleNFT's ownership check
- VotingSystem's voting logic
- Cross-contract calls

---

### Comprehensive Exercise 3: Token-Gated NFT
**Objective**: Combine Level 3 and Level 5

**Tasks**:
Create an NFT contract where only users holding a certain amount of tokens can mint

**Concepts needed**:
- SimpleToken's balance query
- SimpleNFT's minting logic
- require condition checks

---

## Challenge Exercises

### Challenge 1: Create a DAO (Decentralized Autonomous Organization)
**Difficulty**: 5/5

**Requirements**:
1. Token holders can create proposals
2. Voting weight based on token holdings
3. Proposals are automatically executed after passing
4. Includes fund management features

---

### Challenge 2: Create an NFT Marketplace
**Difficulty**: 4/5

**Requirements**:
1. Users can list NFTs for sale
2. Other users can purchase
3. Support auction functionality
4. Charge transaction fees

---

### Challenge 3: Create a Liquidity Mining System
**Difficulty**: 5/5

**Requirements**:
1. Users provide liquidity (token pairs)
2. Earn rewards based on provided liquidity
3. Can withdraw liquidity at any time
4. Rewards are released linearly over time

---

## Learning Notes Template

After completing each exercise, fill out a learning note:

```markdown
### Exercise X.X: [Exercise Name]

**Completion date**: 2026-XX-XX

**Concepts learned**:
- Concept 1: ...
- Concept 2: ...

**Problems encountered**:
1. Problem: ...
   Solution: ...

**Code snippets**:
```solidity
// Code you found important
```

**Reflections**:
...

**Next steps**:
...
```

---

## Learning Progress Tracker

Copy this checklist to track your learning progress:

### Level 6: SimpleDeFi
- [ ] Exercise 6.1: Understanding the staking process
- [ ] Exercise 6.2: Modifying the reward rate
- [ ] Exercise 6.3: Adding a maximum stake limit
- [ ] Exercise 6.4: Understanding payable

### Level 5: SimpleNFT
- [ ] Exercise 5.1: Minting your first NFT
- [ ] Exercise 5.2: NFT vs Token
- [ ] Exercise 5.3: Adding batch minting
- [ ] Exercise 5.4: Understanding the approval mechanism

### Level 4: VotingSystem
- [ ] Exercise 4.1: Creating a voting process
- [ ] Exercise 4.2: Understanding struct
- [ ] Exercise 4.3: Adding voting weight
- [ ] Exercise 4.4: Time control

### Level 3: SimpleToken
- [ ] Exercise 3.1: Understanding token transfers
- [ ] Exercise 3.2: Deep dive into the approval mechanism
- [ ] Exercise 3.3: Adding a transfer fee
- [ ] Exercise 3.4: Understanding mapping

### Level 2: Counter
- [ ] Exercise 2.1: Understanding access control
- [ ] Exercise 2.2: Understanding modifier
- [ ] Exercise 2.3: Adding multiple admins
- [ ] Exercise 2.4: Understanding msg.sender

### Level 1: BasicStorage
- [ ] Exercise 1.1: Your first smart contract
- [ ] Exercise 1.2: Understanding state variables
- [ ] Exercise 1.3: view vs pure
- [ ] Exercise 1.4: Adding new features
- [ ] Exercise 1.5: Understanding events

### Comprehensive Exercises
- [ ] Comprehensive Exercise 1: Token staking system
- [ ] Comprehensive Exercise 2: NFT voting system
- [ ] Comprehensive Exercise 3: Token-gated NFT

### Challenge Exercises
- [ ] Challenge 1: Create a DAO
- [ ] Challenge 2: Create an NFT marketplace
- [ ] Challenge 3: Create a liquidity mining system

---

## Exercise Tips

1. **Complete in order**: From Level 6 to Level 1 (reverse)
2. **Hands-on practice**: Don't just read, write code
3. **Take notes**: Write down your understanding and questions
4. **Practice repeatedly**: Practice important concepts multiple times
5. **Seek help**: Check documentation or ask questions when you encounter problems

---

Happy learning! Remember, every error is a learning opportunity!
