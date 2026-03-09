# Solidity Core Concepts Quick Reference

This document provides a quick reference for all important concepts. When you encounter a concept you don't understand during your learning, you can quickly look it up here.

---

## Table of Contents

1. [Basic Concepts](#basic-concepts)
2. [Data Types](#data-types)
3. [Function Modifiers](#function-modifiers)
4. [Access Control](#access-control)
5. [Special Variables](#special-variables)
6. [Events](#events)
7. [Error Handling](#error-handling)
8. [Advanced Concepts](#advanced-concepts)

---

## Basic Concepts

### State Variables

Permanent data stored on the blockchain.

```solidity
// State variables
uint256 public count;           // Public, automatically generates getter
string private name;            // Private, only accessible internally
address internal owner;         // Internal, accessible by inheriting contracts
```

**Characteristics**:
- Permanently stored on the blockchain
- Modifying requires gas consumption
- Accessible by all functions

**In which contract**: Level 1 (BasicStorage)

---

### Local Variables

Temporary variables inside functions.

```solidity
function calculate() public {
    uint256 temp = 100;         // Local variable
    uint256 result = temp * 2;  // Only valid within the function
}
```

**Characteristics**:
- Only exists during function execution
- Does not consume storage gas
- Destroyed after function ends

---

### Memory Location

```solidity
// storage - Location of state variables (permanent storage)
uint256[] storage myArray;

// memory - Temporary data (function parameters, return values)
function process(string memory _text) public {
    // _text is in memory, destroyed after function ends
}

// calldata - Read-only temporary data (more gas efficient)
function process(string calldata _text) external {
    // _text is read-only, cannot be modified
}
```

**Use cases**:
- `storage`: State variables
- `memory`: Function parameters, local variables
- `calldata`: Parameters of external functions (read-only)

---

## Data Types

### Value Types

#### Integers
```solidity
uint256 public count;       // Unsigned integer (0 to 2^256-1)
uint8 public smallNumber;   // 8-bit (0 to 255)
int256 public temperature;  // Signed integer (can be negative)
```

#### Boolean
```solidity
bool public isActive = true;
bool public hasVoted = false;
```

#### Address
```solidity
address public owner;                    // Regular address
address payable public recipient;        // Address that can receive ETH

// Address operations
owner.balance;                           // Query balance
recipient.transfer(1 ether);             // Transfer
```

#### Bytes
```solidity
bytes32 public hash;        // Fixed-size byte array
bytes public data;          // Dynamic byte array
```

---

### Reference Types

#### Arrays
```solidity
// Fixed-size array
uint256[5] public fixedArray;

// Dynamic array
uint256[] public dynamicArray;

// Operations
dynamicArray.push(100);              // Add element
uint256 length = dynamicArray.length; // Get length
dynamicArray.pop();                  // Remove last element
```

#### Strings
```solidity
string public name = "MyToken";
string private description;

// Note: Strings cannot be directly compared or concatenated
// Use keccak256 hash for comparison
```

#### Structs
```solidity
struct User {
    address wallet;
    uint256 balance;
    bool isActive;
}

User public user;
user = User(msg.sender, 100, true);

// Or
user = User({
    wallet: msg.sender,
    balance: 100,
    isActive: true
});
```

**In which contract**: Level 4 (VotingSystem)

#### Mapping
```solidity
// Simple mapping
mapping(address => uint256) public balances;

// Nested mapping
mapping(address => mapping(address => uint256)) public allowances;

// Usage
balances[msg.sender] = 100;
uint256 myBalance = balances[msg.sender];
```

**Characteristics**:
- Key-value storage
- All keys exist by default, with value 0
- Cannot iterate over all keys
- Cannot get the length

**In which contract**: Level 2 (Counter)

---

## Function Modifiers

### Visibility Modifiers

```solidity
// public - Anyone can call
function publicFunction() public { }

// external - Can only be called from outside (more gas efficient)
function externalFunction() external { }

// internal - Can only be called internally and by inheriting contracts
function internalFunction() internal { }

// private - Can only be called by the current contract
function privateFunction() private { }
```

**Selection guide**:
- External calls -> `external`
- Both internal and external calls needed -> `public`
- Only for inheriting contracts -> `internal`
- Completely private -> `private`

---

### State Modifiers

```solidity
// view - Read-only, does not modify state
function getBalance() public view returns (uint256) {
    return balance;  // Only reads
}

// pure - Neither reads nor writes state
function add(uint256 a, uint256 b) public pure returns (uint256) {
    return a + b;  // Only computes
}

// payable - Can receive ETH
function deposit() public payable {
    // msg.value is the amount of ETH sent
}
```

**Gas consumption**:
- `view`: Free for external calls, costs gas when called within a contract
- `pure`: Free for external calls, costs gas when called within a contract
- Regular functions: Always cost gas
- `payable`: Costs gas, but can receive ETH

**In which contract**:
- `view`/`pure`: Level 1 (BasicStorage)
- `payable`: Level 6 (SimpleDeFi)

---

### Custom Modifiers

```solidity
// Define a modifier
modifier onlyOwner() {
    require(msg.sender == owner, "Only owner can call");
    _;  // Continue executing the function body
}

// Use a modifier
function reset() public onlyOwner {
    count = 0;
}

// Modifier with parameters
modifier minAmount(uint256 _min) {
    require(msg.value >= _min, "Insufficient amount");
    _;
}

function stake() public payable minAmount(1 ether) {
    // ...
}
```

**Purpose**:
- Code reuse
- Permission checking
- Condition validation
- Makes code clearer

**In which contract**: Level 2 (Counter)

---

## Access Control

### msg.sender

The address of the current caller.

```solidity
function whoAmI() public view returns (address) {
    return msg.sender;  // Returns the caller's address
}

// Used for permission control
require(msg.sender == owner, "Not authorized");
```

**In which contract**: Level 2 (Counter)

---

### Ownership Pattern

```solidity
address public owner;

constructor() {
    owner = msg.sender;  // Deployer becomes the owner
}

modifier onlyOwner() {
    require(msg.sender == owner, "Only owner");
    _;
}

function transferOwnership(address newOwner) public onlyOwner {
    owner = newOwner;
}
```

**In which contract**: Level 2 (Counter)

---

## Special Variables

### msg (Message)

```solidity
msg.sender    // Caller's address
msg.value     // Amount of ETH sent (in wei)
msg.data      // Complete call data
msg.sig       // Function signature (first 4 bytes)
```

### block (Block)

```solidity
block.timestamp    // Current block timestamp (seconds)
block.number       // Current block number
block.difficulty   // Current block difficulty
block.gaslimit     // Current block gas limit
```

**Notes**:
- `block.timestamp` can be slightly manipulated by miners (+/-15 seconds)
- Do not use for critical random number generation

**In which contract**: Level 4 (VotingSystem), Level 6 (SimpleDeFi)

### tx (Transaction)

```solidity
tx.origin      // Transaction originator (not recommended)
tx.gasprice    // Transaction gas price
```

---

## Events

### Defining and Emitting Events

```solidity
// Define an event
event Transfer(address indexed from, address indexed to, uint256 value);
event Approval(address indexed owner, address indexed spender, uint256 value);

// Emit an event
function transfer(address to, uint256 amount) public {
    // ...
    emit Transfer(msg.sender, to, amount);
}
```

### The indexed Keyword

```solidity
event Transfer(
    address indexed from,    // Can be indexed and filtered
    address indexed to,      // Can be indexed and filtered
    uint256 value           // Cannot be indexed, but will be recorded
);

// Frontend can filter like this
// filter: { from: userAddress }
```

**Characteristics**:
- Cheaper than storing data
- Frontend can listen for them
- Can be filtered and searched
- Cannot be read inside the contract
- Maximum 3 indexed parameters

**In which contract**: All contracts have them

---

## Error Handling

### require

Used to validate conditions; rolls back the transaction on failure.

```solidity
require(condition, "Error message");

// Examples
require(msg.sender == owner, "Only owner can call");
require(balance >= amount, "Insufficient balance");
require(amount > 0, "Amount must be positive");
```

**Characteristics**:
- Refunds remaining gas
- Suitable for validating inputs and conditions
- Error message is returned to the caller

---

### revert

Actively rolls back the transaction.

```solidity
if (someCondition) {
    revert("Error message");
}

// Or use custom errors (more gas efficient)
error InsufficientBalance(uint256 available, uint256 required);

if (balance < amount) {
    revert InsufficientBalance(balance, amount);
}
```

---

### assert

Used to check conditions that should never occur (internal errors).

```solidity
assert(balance >= 0);  // This should always be true
```

**Characteristics**:
- Consumes all remaining gas
- Only use to check internal errors
- Should not trigger under normal conditions

---

## Advanced Concepts

### Constructor

Executed once when the contract is deployed.

```solidity
constructor(uint256 _initialValue) {
    owner = msg.sender;
    value = _initialValue;
}
```

**In which contract**: All contracts have one

---

### Receiving ETH

```solidity
// receive - Receives pure ETH transfers
receive() external payable {
    // Executed when someone sends ETH
}

// fallback - Executed when a non-existent function is called
fallback() external payable {
    // Fallback function
}
```

**In which contract**: Level 6 (SimpleDeFi)

---

### Transferring ETH

```solidity
// transfer - Reverts on failure (recommended)
payable(recipient).transfer(amount);

// send - Returns bool, must check
bool success = payable(recipient).send(amount);
require(success, "Transfer failed");

// call - Most flexible, recommended for large transfers
(bool success, ) = payable(recipient).call{value: amount}("");
require(success, "Transfer failed");
```

**Selection guide**:
- Small transfers -> `transfer`
- Need to handle failure -> `send`
- Large or complex transfers -> `call`

**In which contract**: Level 6 (SimpleDeFi)

---

### Time Units

```solidity
1 seconds   // 1 second
1 minutes   // 60 seconds
1 hours     // 3600 seconds
1 days      // 86400 seconds
1 weeks     // 604800 seconds

// Usage example
uint256 deadline = block.timestamp + 7 days;
require(block.timestamp < deadline, "Expired");
```

**In which contract**: Level 4 (VotingSystem), Level 6 (SimpleDeFi)

---

### Ether Units

```solidity
1 wei         // Smallest unit
1 gwei        // 10^9 wei
1 ether       // 10^18 wei

// Usage example
require(msg.value >= 1 ether, "Minimum 1 ETH");
uint256 amount = 0.5 ether;
```

---

### Type Conversion

```solidity
// Address conversion
address payable recipient = payable(someAddress);

// Integer conversion
uint256 big = 1000;
uint8 small = uint8(big);  // Note: May overflow

// Bytes conversion
bytes32 hash = keccak256(abi.encodePacked("text"));
```

---

### Hash Functions

```solidity
// keccak256 - Most commonly used hash function
bytes32 hash = keccak256(abi.encodePacked("Hello", "World"));

// Comparing strings
function compareStrings(string memory a, string memory b) public pure returns (bool) {
    return keccak256(abi.encodePacked(a)) == keccak256(abi.encodePacked(b));
}
```

---

## Concept Relationship Diagram

```
Foundation Layer (Level 1)
├── State variables
├── Functions (view/pure)
├── Events
└── require

Access Control Layer (Level 2)
├── msg.sender
├── modifier
├── mapping
└── Ownership

Token Layer (Level 3)
├── Balance management
├── Approval mechanism
├── Transfer logic
└── Nested mapping

Business Logic Layer (Level 4)
├── struct
├── Time control
├── Complex state management
└── Business processes

Application Layer (Level 5-6)
├── NFT logic
├── DeFi logic
├── payable
└── Comprehensive applications
```

---

## Quick Lookup

### I want to...

**Store data**
-> State variables (Level 1)

**Read data**
-> view functions (Level 1)

**Restrict who can call**
-> modifier + msg.sender (Level 2)

**Store key-value pairs**
-> mapping (Level 2)

**Record logs**
-> event (Level 1)

**Receive ETH**
-> payable (Level 6)

**Transfer ETH**
-> transfer/send/call (Level 6)

**Control time**
-> block.timestamp (Level 4)

**Organize complex data**
-> struct (Level 4)

**Create a token**
-> SimpleToken (Level 3)

**Create an NFT**
-> SimpleNFT (Level 5)

**Create DeFi**
-> SimpleDeFi (Level 6)

---

## Best Practices

### Security

```solidity
// Good practice
require(amount > 0, "Amount must be positive");
require(msg.sender == owner, "Not authorized");

// Bad practice
if (amount > 0) {  // Should use require
    // ...
}
```

### Gas Optimization

```solidity
// Use calldata (external functions)
function process(string calldata _text) external { }

// Use uint256 (more gas efficient than uint8)
uint256 public count;

// Batch operations
function batchTransfer(address[] calldata recipients) external { }
```

### Code Clarity

```solidity
// Use meaningful variable names
uint256 totalSupply;
address owner;

// Add comments
/// @notice Transfer tokens
/// @param to Recipient address
/// @param amount Transfer amount
function transfer(address to, uint256 amount) public { }

// Use modifiers
modifier onlyOwner() {
    require(msg.sender == owner);
    _;
}
```

---

## Suggested Learning Order

1. **Master the basics first** (Level 1)
   - State variables
   - view functions
   - event
   - require

2. **Then learn access control** (Level 2)
   - msg.sender
   - modifier
   - mapping

3. **Then learn applications** (Level 3-6)
   - Tokens
   - Voting
   - NFTs
   - DeFi

---

This quick reference will be continuously updated as you learn. It is recommended that you:
1. Bookmark this document
2. Look up concepts here whenever you encounter something you don't understand
3. Add your own notes
4. Review regularly

Happy Learning!
