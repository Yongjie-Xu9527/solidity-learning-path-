# Smart Contract Security Guide

## Overview

This document explains the security considerations in the project, particularly the prevention of **Reentrancy Attacks**.

---

## What is a Reentrancy Attack?

### Definition

A reentrancy attack is one of the most common vulnerabilities in smart contracts. An attacker exploits a callback function during a contract's transfer to call the contract again, repeatedly withdrawing funds before the state is updated.

### Famous Case: The DAO Attack (2016)

- Loss: 3.6 million ETH (approximately $50 million at the time)
- Led to the Ethereum hard fork (ETH and ETC)
- Cause: State not updated before transfer

---

## Vulnerability Example

### Vulnerable Code

```solidity
function withdraw(uint256 amount) public {
    require(balances[msg.sender] >= amount);

    // Bad: Transfer first
    (bool success, ) = msg.sender.call{value: amount}("");
    require(success);

    // Bad: Update state after (too late!)
    balances[msg.sender] -= amount;
}
```

### Attack Flow

```
1. Attacker calls withdraw(10 ETH)
2. Contract transfers 10 ETH to attacker
3. Attacker's receive() function is triggered
4. Inside receive(), withdraw(10 ETH) is called again
5. At this point, balances hasn't been reduced yet!
6. Repeat steps 2-5 until the contract balance is drained
```

### Attack Contract Example

```solidity
contract Attacker {
    VulnerableContract victim;

    constructor(address _victim) {
        victim = VulnerableContract(_victim);
    }

    // Initiate attack
    function attack() external payable {
        victim.deposit{value: msg.value}();
        victim.withdraw(msg.value);
    }

    // Reentrancy point
    receive() external payable {
        if (address(victim).balance >= 1 ether) {
            victim.withdraw(1 ether);  // Repeated call!
        }
    }
}
```

---

## Prevention Method: CEI Pattern

### What is CEI?

**CEI** = **C**hecks-**E**ffects-**I**nteractions

1. **Checks**: Validate conditions
2. **Effects**: Update state
3. **Interactions**: External calls

### Core Principle

> **Update state first, then make external calls**

---

## Fixes in This Project

### SimpleDeFi Contract Fix

#### Before Fix (Vulnerable)

```solidity
function withdraw(uint256 _amount) public {
    // ... checks ...

    // Bad: Transfer reward first
    uint256 reward = calculateReward(msg.sender);
    if (reward > 0) {
        (bool success, ) = payable(msg.sender).call{value: reward}("");
        require(success);
    }

    // Bad: Update state after
    userStake.amount -= withdrawAmount;
    totalStaked -= withdrawAmount;

    // Bad: Then transfer principal
    payable(msg.sender).transfer(withdrawAmount);
}
```

**Problem**: During the first `call`, the attacker can re-enter, and at that point the state hasn't been updated yet!

---

#### After Fix (Secure)

```solidity
function withdraw(uint256 _amount) public {
    // 1. Checks - Validate conditions
    Stake storage userStake = stakes[msg.sender];
    require(userStake.amount > 0, "No staking found");
    require(
        block.timestamp >= userStake.timestamp + minStakingPeriod,
        "Minimum staking period not met"
    );

    uint256 withdrawAmount = _amount == 0 ? userStake.amount : _amount;
    require(withdrawAmount <= userStake.amount, "Insufficient staked amount");

    // Calculate reward
    uint256 reward = calculateReward(msg.sender);

    // 2. Effects - Update all state (Critical!)
    if (reward > 0) {
        userStake.rewardDebt += reward;
    }

    userStake.amount -= withdrawAmount;  // Update first
    totalStaked -= withdrawAmount;       // Update first

    if (userStake.amount == 0) {
        delete stakes[msg.sender];
    } else {
        userStake.timestamp = block.timestamp;
    }

    // 3. Interactions - External calls (placed last)
    if (reward > 0 && address(this).balance >= reward) {
        (bool rewardSuccess, ) = payable(msg.sender).call{value: reward}("");
        require(rewardSuccess, "Reward transfer failed");
        emit RewardClaimed(msg.sender, reward);
    }

    (bool principalSuccess, ) = payable(msg.sender).call{value: withdrawAmount}("");
    require(principalSuccess, "Principal transfer failed");

    emit Withdrawn(msg.sender, withdrawAmount);
}
```

**Why it's secure**:
- State is updated at lines 140-146 already
- Even if the attacker re-enters, `userStake.amount` has already been reduced
- The second call will fail due to insufficient balance

---

### claimReward Function Fix

#### Before Fix

```solidity
function claimReward() public {
    require(stakes[msg.sender].amount > 0, "No staking found");

    uint256 reward = calculateReward(msg.sender);
    require(reward > 0, "No reward to claim");

    // Bad: Transfer first
    payable(msg.sender).transfer(reward);

    // Bad: Update state after
    stakes[msg.sender].timestamp = block.timestamp;
    stakes[msg.sender].rewardDebt += reward;
}
```

#### After Fix

```solidity
function claimReward() public {
    require(stakes[msg.sender].amount > 0, "No staking found");

    uint256 reward = calculateReward(msg.sender);
    require(reward > 0, "No reward to claim");
    require(address(this).balance >= reward, "Insufficient contract balance");

    // Good: Update state first
    stakes[msg.sender].timestamp = block.timestamp;
    stakes[msg.sender].rewardDebt += reward;

    // Good: Transfer after
    (bool success, ) = payable(msg.sender).call{value: reward}("");
    require(success, "Reward transfer failed");

    emit RewardClaimed(msg.sender, reward);
}
```

---

## Other Security Considerations

### 1. Why Use `call` Instead of `transfer`?

```solidity
// Not recommended: transfer (fixed 2300 gas)
payable(recipient).transfer(amount);

// Recommended: call (forwards all gas)
(bool success, ) = payable(recipient).call{value: amount}("");
require(success, "Transfer failed");
```

**Reasons**:
- `transfer` only provides 2300 gas, which may not be enough
- Some wallet contracts require more gas
- After EIP-1884, `transfer` may fail

---

### 2. Time Lock

```solidity
uint256 public minStakingPeriod = 1 days;

require(
    block.timestamp >= userStake.timestamp + minStakingPeriod,
    "Minimum staking period not met"
);
```

**Purpose**:
- Prevent flash loan attacks
- Prevent quick entry/exit arbitrage
- Ensure staking lasts a meaningful duration

---

### 3. Other Best Practices

#### Use OpenZeppelin's ReentrancyGuard

```solidity
import "@openzeppelin/contracts/security/ReentrancyGuard.sol";

contract SimpleDeFi is ReentrancyGuard {
    function withdraw(uint256 _amount) public nonReentrant {
        // ...
    }
}
```

#### Limit Gas

```solidity
// Limit gas for transfers
(bool success, ) = payable(recipient).call{value: amount, gas: 2300}("");
```

#### Use Pull over Push Pattern

```solidity
// Bad: Push pattern (actively push)
function distribute() public {
    for (uint i = 0; i < users.length; i++) {
        users[i].transfer(rewards[i]);  // May fail
    }
}

// Good: Pull pattern (users actively claim)
function claim() public {
    uint256 reward = rewards[msg.sender];
    rewards[msg.sender] = 0;
    payable(msg.sender).transfer(reward);
}
```

---

## Learning Resources

### Reentrancy Attack Cases

1. **The DAO (2016)**
   - Loss: 3.6 million ETH
   - Cause: Reentrancy vulnerability

2. **Lendf.Me (2020)**
   - Loss: $25 million
   - Cause: ERC777 reentrancy

3. **Cream Finance (2021)**
   - Loss: $130 million
   - Cause: Reentrancy + flash loan

### Recommended Reading

- [Solidity Security Best Practices](https://consensys.github.io/smart-contract-best-practices/)
- [SWC Registry - Reentrancy](https://swcregistry.io/docs/SWC-107)
- [OpenZeppelin Security Guide](https://docs.openzeppelin.com/contracts/security)

### Practice Platforms

- [Ethernaut](https://ethernaut.openzeppelin.com/) - Level 1: Fallback, Level 10: Re-entrancy
- [Damn Vulnerable DeFi](https://www.damnvulnerabledefi.xyz/)

---

## Checklist

When writing smart contracts, check the following:

### Reentrancy Attack Prevention
- [ ] Is the CEI pattern followed?
- [ ] Is state updated before external calls?
- [ ] Is ReentrancyGuard used?
- [ ] Have all external call points been considered?

### Transfer Safety
- [ ] Is `call` used instead of `transfer`?
- [ ] Is the transfer return value checked?
- [ ] Is transfer failure handled?

### Access Control
- [ ] Are there proper permission checks?
- [ ] Are modifiers like `onlyOwner` used?
- [ ] Is unauthorized access prevented?

### Integer Safety
- [ ] Could overflow/underflow occur?
- [ ] Is Solidity 0.8+ used (built-in overflow checks)?

### Time Dependency
- [ ] Is `block.timestamp` relied upon?
- [ ] Is miner time manipulation considered (+/-15 seconds)?

---

## Summary

### The Essence of Reentrancy Attacks

> **Making external calls before state is updated**

### The Core of Prevention

> **CEI Pattern: Update state first, then make external calls**

### Remember

1. **Always update state first**
2. **Put external calls last**
3. **Use ReentrancyGuard as additional protection**
4. **Auditing and testing are essential**

---

## Acknowledgments

Thanks to user @redtea for discovering the reentrancy vulnerability in the SimpleDeFi contract!

This was a great learning opportunity, demonstrating:
1. The importance of code review
2. The necessity of security awareness
3. The spirit of continuous learning and improvement

**Security is the top priority in smart contract development!**

---

## Reporting Security Issues

If you discover other security issues, please:
1. Do not disclose publicly
2. Contact through private channels
3. Provide detailed reproduction steps
4. We will fix promptly and give credit

---

**Remember: On the blockchain, code is law. Once deployed, it cannot be undone. Security first!**
