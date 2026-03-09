// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";

contract LiquidityMining is Ownable, ReentrancyGuard {

    struct UserInfo {
        uint256 liquidityA;      // Amount of token A provided by the user
        uint256 liquidityB;      // Amount of token B provided by the user
        uint256 startTime;       // Start time
        uint256 lastClaimTime;   // Last claim time
        uint256 totalClaimed;    // Total rewards claimed
    }

    IERC20 public tokenA;
    IERC20 public tokenB;
    IERC20 public rewardToken; // Reward token
    uint256 public rewardRate; // Reward rate

    // Pool information
    uint256 public totalLiquidityA;
    uint256 public totalLiquidityB;
    uint256 public totalReward;
    
    // User address => user info
    mapping(address => UserInfo) public providers;

    event LiquidityAdded(address indexed user, uint256 amountA, uint256 amountB); // Liquidity added
    event LiquidityRemoved(address indexed user, uint256 amountA, uint256 amountB); // Liquidity removed
    event RewardClaimed(address indexed user, uint256 rewardAmount); // Reward claimed

    /*
     * @dev Constructor
     * @param _tokenA Token A
     * @param _tokenB Token B
     * @param _rewardToken Reward token
     * @param _rewardRate Reward rate
     */
    constructor(IERC20 _tokenA, IERC20 _tokenB, IERC20 _rewardToken, uint256 _rewardRate) Ownable(msg.sender) {
        tokenA = _tokenA;
        tokenB = _tokenB;
        rewardToken = _rewardToken;
        rewardRate = _rewardRate;
    }

    /*
     * @dev Add liquidity
     * @param amountA Amount of token A
     * @param amountB Amount of token B
     */
    function addLiquidity(uint256 amountA, uint256 amountB) public nonReentrant {
        require(amountA > 0 && amountB > 0, "Amounts must be greater than 0");
        
        // If the user has already provided liquidity, settle rewards first
        if (providers[msg.sender].liquidityA > 0) {
            uint256 pendingReward = calculateReward(msg.sender);
            if (pendingReward > 0) {
                providers[msg.sender].totalClaimed += pendingReward;
                // Update last claim time (reset timer)
                providers[msg.sender].lastClaimTime = block.timestamp;
            }
        }

        
        // Update user liquidity
        providers[msg.sender].liquidityA += amountA;
        providers[msg.sender].liquidityB += amountB;
        
        // If first time providing, set start time and last claim time
        if (providers[msg.sender].startTime == 0) {
            providers[msg.sender].startTime = block.timestamp;
            providers[msg.sender].lastClaimTime = block.timestamp;
        }
        
        // Update total liquidity
        totalLiquidityA += amountA;
        totalLiquidityB += amountB;

        // Transfer tokens to the contract
        tokenA.transferFrom(msg.sender, address(this), amountA);
        tokenB.transferFrom(msg.sender, address(this), amountB);

        emit LiquidityAdded(msg.sender, amountA, amountB);
    }

    /**
     * @dev Calculate pending rewards
     * Formula: user reward = (user liquidity / total liquidity) * time * reward rate
     */
    function calculateReward(address user) public view returns (uint256) {
        UserInfo memory userInfo = providers[user];
        
        // If the user has not provided liquidity, return 0
        if (userInfo.liquidityA == 0 || totalLiquidityA == 0) {
            return 0;
        }
        
        // Calculate time elapsed (from last claim time to now)
        uint256 lastTime = userInfo.lastClaimTime > 0 ? userInfo.lastClaimTime : userInfo.startTime;
        uint256 timeElapsed = block.timestamp - lastTime;
        
        // Calculate user's liquidity share (simplified: only considers token A)
        // Note: multiply before dividing to avoid precision loss
        uint256 reward = (userInfo.liquidityA * timeElapsed * rewardRate) / totalLiquidityA;
        
        return reward;
    }

    /**
     * @dev Claim rewards
     */
    function claimReward() public nonReentrant {
        uint256 reward = calculateReward(msg.sender);
        require(reward > 0, "No reward to claim");
        
        // Update user state
        providers[msg.sender].lastClaimTime = block.timestamp;
        providers[msg.sender].totalClaimed += reward;
        
        // Transfer reward tokens
        require(rewardToken.transfer(msg.sender, reward), "Transfer failed");
        
        emit RewardClaimed(msg.sender, reward);
    }
    
    /**
     * @dev Remove liquidity
     * @param amountA Amount of token A to withdraw
     * @param amountB Amount of token B to withdraw
     */
    function removeLiquidity(uint256 amountA, uint256 amountB) public nonReentrant {
        UserInfo storage userInfo = providers[msg.sender];
        
        require(userInfo.liquidityA >= amountA, "Insufficient liquidity A");
        require(userInfo.liquidityB >= amountB, "Insufficient liquidity B");
        
        // Claim all pending rewards first
        uint256 pendingReward = calculateReward(msg.sender);
        if (pendingReward > 0) {
            userInfo.totalClaimed += pendingReward;
            require(rewardToken.transfer(msg.sender, pendingReward), "Reward transfer failed");
            emit RewardClaimed(msg.sender, pendingReward);
        }
        
        // Update user liquidity
        userInfo.liquidityA -= amountA;
        userInfo.liquidityB -= amountB;
        userInfo.lastClaimTime = block.timestamp;

        // Update total liquidity
        totalLiquidityA -= amountA;
        totalLiquidityB -= amountB;

        // Transfer tokens back to the user
        require(tokenA.transfer(msg.sender, amountA), "Token A transfer failed");
        require(tokenB.transfer(msg.sender, amountB), "Token B transfer failed");
        
        emit LiquidityRemoved(msg.sender, amountA, amountB);
    }
    
    /**
     * @dev View user information
     */
    function getUserInfo(address user) public view returns (
        uint256 liquidityA,
        uint256 liquidityB,
        uint256 startTime,
        uint256 lastClaimTime,
        uint256 totalClaimed,
        uint256 pendingReward
    ) {
        UserInfo memory userInfo = providers[user];
        return (
            userInfo.liquidityA,
            userInfo.liquidityB,
            userInfo.startTime,
            userInfo.lastClaimTime,
            userInfo.totalClaimed,
            calculateReward(user)
        );
    }
}