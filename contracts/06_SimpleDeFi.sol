// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
/**
 * @title SimpleDeFi - Simple DeFi Contract (Staking Pool)
 * @dev Learn basic DeFi concepts: staking, rewards, liquidity
 *
 * Key learning points:
 * - Staking mechanism
 * - Reward calculation
 * - Time locking
 * - Yield distribution
 * - Payable functions and ETH transfers
 *
 * Security considerations:
 * - Uses CEI pattern (Checks-Effects-Interactions) to prevent reentrancy attacks
 * - Updates state before making external calls
 * - Uses call instead of transfer for ETH transfers
 * - Time lock prevents flash loan attacks
 *
 * Functionality: Users can stake ETH and earn rewards based on staking duration
 */
contract SimpleDeFi is ReentrancyGuard {
    // Staking info struct
    struct Stake {
        uint256 amount;        // Staked amount
        uint256 timestamp;     // Staking time
        uint256 rewardDebt;    // Rewards already claimed
    }
    
    // State variables
    address public owner;
    uint256 public totalStaked;           // Total staked amount
    uint256 public rewardRate = 10;       // Reward rate: 10% APY (simplified calculation)
    uint256 public minStakingPeriod = 1 days;  // Minimum staking period
    uint256 private maxRewardPool = 1000 ether; // Maximum reward pool
    // Reward distributed per second
    uint256 private rewardPerSecond = 1 ether;
    // Total distribution limit
    uint256 private totalRewardDistributed = 0;
    // User staking info
    mapping(address => Stake) public stakes;
    
    // Events
    event Staked(address indexed user, uint256 amount);
    event Withdrawn(address indexed user, uint256 amount);
    event RewardClaimed(address indexed user, uint256 reward);
    event RewardRateUpdated(uint256 newRate);
    
    modifier onlyOwner() {
        require(msg.sender == owner, "Only owner can call this");
        _;
    }
    
    constructor() {
        owner = msg.sender;
    }
    
    /**
     * @dev Stake ETH
     * Uses the payable keyword to receive ETH
     */
    function stake() public payable {
        require(msg.value > 0, "Cannot stake 0 ETH");
        
        // If the user already has a stake, settle rewards first
        if (stakes[msg.sender].amount > 0) {
            uint256 pendingReward = calculateReward(msg.sender);
            stakes[msg.sender].rewardDebt += pendingReward;
        }
        
        // Update staking info
        stakes[msg.sender].amount += msg.value;
        stakes[msg.sender].timestamp = block.timestamp;
        totalStaked += msg.value;
        
        emit Staked(msg.sender, msg.value);
    }
    
    /**
     * @dev Calculate pending rewards
     * @param _user User address
     */
    function calculateReward(address _user) public view returns (uint256) {
        Stake memory userStake = stakes[_user];
        
        if (userStake.amount == 0) {
            return 0;
        }
        
        // Calculate staking duration (in seconds)
        uint256 stakingDuration = block.timestamp - userStake.timestamp;
        
        // Simplified reward calculation: (staked amount * APY * duration) / (seconds in 365 days * 100)
        // Real projects would use more complex algorithms
        uint256 reward = (userStake.amount * rewardRate * stakingDuration) / (365 days * 100);
        
        return reward;
    }
    
    /**
     * @dev Claim rewards
     * @notice Uses CEI pattern to prevent reentrancy attacks
     */
    function claimReward() public {
        require(stakes[msg.sender].amount > 0, "No staking found");
        
        uint256 reward = calculateReward(msg.sender);
        require(reward > 0, "No reward to claim");
        require(address(this).balance >= reward, "Insufficient contract balance");
        
        // ===== CEI pattern: update state (Effects) first, then transfer (Interactions) =====

        // 1. Update timestamp and reward debt (prevent reentrancy)
        stakes[msg.sender].timestamp = block.timestamp;
        stakes[msg.sender].rewardDebt += reward;
        
        // 2. Transfer reward (external call placed last)
        (bool success, ) = payable(msg.sender).call{value: reward}("");
        require(success, "Reward transfer failed");
        
        emit RewardClaimed(msg.sender, reward);
    }
    
    /**
     * @dev Withdraw stake
     * @param _amount Amount to withdraw (0 means withdraw all)
     */
    function withdraw(uint256 _amount) public nonReentrant {
        Stake storage userStake = stakes[msg.sender];
        require(userStake.amount > 0, "No staking found");
        
        // Check minimum staking period
        require(
            block.timestamp >= userStake.timestamp + minStakingPeriod,
            "Minimum staking period not met"
        );
        
        // Determine withdrawal amount
        uint256 withdrawAmount = _amount == 0 ? userStake.amount : _amount;
        require(withdrawAmount <= userStake.amount, "Insufficient staked amount");
        
        // Calculate reward
        uint256 reward = calculateReward(msg.sender);
        
        // ===== CEI pattern: update all state (Effects) first, then make external calls (Interactions) =====
        // This prevents reentrancy attacks

        // 1. Update reward state
        if (reward > 0) {
            userStake.rewardDebt += reward;
        }
        
        // 2. Update staking state (critical: update before transfer)
        userStake.amount -= withdrawAmount;
        totalStaked -= withdrawAmount;
        
        // 3. Update timestamp or delete record
        if (userStake.amount == 0) {
            delete stakes[msg.sender];
        } else {
            userStake.timestamp = block.timestamp;
        }
        
        // ===== All state updates complete, now make external calls =====

        // 4. Transfer reward (if any)
        if (reward > 0 && address(this).balance >= reward) {
            (bool rewardSuccess, ) = payable(msg.sender).call{value: reward}("");
            require(rewardSuccess, "Reward transfer failed");
            emit RewardClaimed(msg.sender, reward);
        }
        
        // 5. Transfer principal
        (bool principalSuccess, ) = payable(msg.sender).call{value: withdrawAmount}("");
        require(principalSuccess, "Principal transfer failed");
        
        emit Withdrawn(msg.sender, withdrawAmount);
    }
    
    /**
     * @dev Get user staking info
     */
    function getStakeInfo(address _user) public view returns (
        uint256 amount,
        uint256 timestamp,
        uint256 pendingReward,
        uint256 totalRewardClaimed
    ) {
        Stake memory userStake = stakes[_user];
        return (
            userStake.amount,
            userStake.timestamp,
            calculateReward(_user),
            userStake.rewardDebt
        );
    }
    
    /**
     * @dev Update the reward rate (owner only)
     * @param _newRate New APY (percentage)
     */
    function setRewardRate(uint256 _newRate) public onlyOwner {
        require(_newRate <= 100, "Rate cannot exceed 100%");
        rewardRate = _newRate;
        emit RewardRateUpdated(_newRate);
    }
    
    /**
     * @dev Fund the contract to pay rewards (owner only)
     */
    function fundContract() public payable onlyOwner {
        require(msg.value > 0, "Must send some ETH");
    }
    
    /**
     * @dev Get the contract balance
     */
    function getContractBalance() public view returns (uint256) {
        return address(this).balance;
    }
    
    /**
     * @dev Emergency withdrawal (owner only, for contract upgrades or emergencies)
     */
    function emergencyWithdraw() public onlyOwner {
        payable(owner).transfer(address(this).balance);
    }
    
    /**
     * @dev Fallback function to receive ETH
     */
    receive() external payable {
        // Allow the contract to receive ETH
    }
}
