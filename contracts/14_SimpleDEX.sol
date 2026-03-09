// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import "@openzeppelin/contracts/utils/Pausable.sol";
import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/utils/math/Math.sol";

/**
 * @title SimpleDEX - Simplified Decentralized Exchange
 * @dev Educational DEX based on Uniswap V2 principles (with protocol fees and emergency pause)
 *
 * Core concepts:
 * 1. Constant product formula: x * y = k
 * 2. Automated Market Maker (AMM)
 * 3. Liquidity Provision (LP)
 * 4. Slippage control
 * 5. Emergency pause mechanism
 * 6. TWAP price oracle
 * 7. Protocol fee distribution
 *
 * Key learning points:
 * - Understand how AMMs work
 * - Understand how price is determined by supply and demand
 * - Understand the role of liquidity providers
 * - Understand fee distribution (0.3% total trading fee: 0.1% to protocol, 0.2% to LPs)
 * - Understand the basics of protocol governance (fee collection and distribution)
 * - Understand the importance of emergency pause
 *
 * Fee distribution:
 * - Total trading fee: 0.3%
 *   - Protocol fee: 0.1% (withdrawable, supports protocol sustainability)
 *   - LP fee: 0.2% (stays in the pool, LPs earn it by removing liquidity)
 *
 * Security features:
 * - Pausable: Owner can pause/unpause trading
 * - ReentrancyGuard: Prevents reentrancy attacks
 * - Ownable: Only the owner can manage the contract
 * - EmergencyWithdraw: Users can still withdraw liquidity when paused
 * - Protocol Fee: Protocol can collect partial fees to support operations
 *
 * Simplifications:
 * - Only supports one trading pair (tokenA <-> tokenB)
 * - Some boundary checks are simplified
 * - Core algorithm logic is preserved
 */
contract SimpleDEX is ERC20, ReentrancyGuard, Pausable, Ownable {
    
    // ==================== State Variables ====================

    IERC20 public immutable tokenA;  // First token of the trading pair
    IERC20 public immutable tokenB;  // Second token of the trading pair

    uint256 public reserveA;  // Reserve of tokenA
    uint256 public reserveB;  // Reserve of tokenB

    uint256 public constant MINIMUM_LIQUIDITY = 1000;  // Minimum liquidity (prevents division by zero)
    uint256 public constant FEE_DENOMINATOR = 1000;    // Fee denominator
    uint256 public constant FEE_NUMERATOR = 3;         // Total fee numerator (0.3%)
    uint256 public constant PROTOCOL_FEE_NUMERATOR = 1; // Protocol fee numerator (0.1%)
    // LP fee = FEE_NUMERATOR - PROTOCOL_FEE_NUMERATOR = 0.2%

    // ==================== Protocol Fee Mechanism ====================
    //
    // Fee distribution (0.3% total trading fee):
    //   - 0.1% to protocol (withdrawable)
    //   - 0.2% to LPs (stays in the pool)
    //
    // Protocol fees accumulate in separate variables and can be withdrawn by the owner

    /// @dev Accumulated withdrawable tokenA for the protocol
    uint256 public protocolFeeA;

    /// @dev Accumulated withdrawable tokenB for the protocol
    uint256 public protocolFeeB;

    /// @dev Protocol fee recipient address (can be changed by owner)
    address public feeRecipient;

    // ==================== TWAP Price Oracle Variables ====================
    //
    // Principle: Each time reserves change, accumulate "current price * seconds since last update"
    //
    //   priceACumulativeLast += (reserveB / reserveA) * timeElapsed
    //   priceBCumulativeLast += (reserveA / reserveB) * timeElapsed
    //
    // TWAP = (cumulative_end - cumulative_start) / (time_end - time_start)
    //
    // Why use cumulative prices instead of storing historical prices directly?
    //   - Attackers cannot manipulate both the "recording moment" and the "price" within the same block
    //   - Cumulative values require two different time points to compute an average, inherently preventing flash loan attacks

    /// @dev Cumulative value of how much tokenB 1 tokenA can be swapped for (precision 1e18, units: tokenB/tokenA * seconds)
    uint256 public priceACumulativeLast;

    /// @dev Cumulative value of how much tokenA 1 tokenB can be swapped for (precision 1e18, units: tokenA/tokenB * seconds)
    uint256 public priceBCumulativeLast;

    /// @dev Timestamp of the last cumulative price update (seconds)
    uint32 public blockTimestampLast;

    /**
     * @dev TWAP snapshot struct
     * The caller first saves a snapshot, then later uses the snapshot and current cumulative values to compute the TWAP for that period
     */
    struct TWAPSnapshot {
        uint256 priceACumulative;  // Cumulative tokenA price at snapshot time
        uint256 priceBCumulative;  // Cumulative tokenB price at snapshot time
        uint32  timestamp;         // Timestamp at snapshot time
    }

    // ==================== Events ====================
    
    event LiquidityAdded(
        address indexed provider,
        uint256 amountA,
        uint256 amountB,
        uint256 liquidity
    );
    
    event LiquidityRemoved(
        address indexed provider,
        uint256 amountA,
        uint256 amountB,
        uint256 liquidity
    );
    
    event Swap(
        address indexed user,
        address indexed tokenIn,
        address indexed tokenOut,
        uint256 amountIn,
        uint256 amountOut
    );
    
    event Sync(uint256 reserveA, uint256 reserveB);

    event PriceUpdate(
        uint256 priceAPerB,
        uint256 priceBPerA,
        uint256 timestamp
    );

    /// @dev Emitted each time cumulative prices are updated
    event TWAPUpdated(
        uint256 priceACumulativeLast,
        uint256 priceBCumulativeLast,
        uint32  blockTimestampLast
    );

    /// @dev Emitted when protocol fees are accrued
    event ProtocolFeeAccrued(
        uint256 feeA,
        uint256 feeB
    );

    /// @dev Emitted when protocol fees are withdrawn
    event ProtocolFeeWithdrawn(
        address indexed recipient,
        uint256 amountA,
        uint256 amountB
    );

    /// @dev Emitted when the fee recipient address changes
    event FeeRecipientUpdated(
        address indexed oldRecipient,
        address indexed newRecipient
    );

    // ==================== Constructor ====================

    /**
     * @dev Create a new trading pair
     * @param _tokenA First token address
     * @param _tokenB Second token address
     */
    constructor(
        address _tokenA,
        address _tokenB
    ) ERC20("SimpleDEX LP Token", "SLP") Ownable(msg.sender) {
        require(_tokenA != address(0) && _tokenB != address(0), "Invalid token address");
        require(_tokenA != _tokenB, "Identical tokens");

        tokenA = IERC20(_tokenA);
        tokenB = IERC20(_tokenB);
        // Default fee recipient is the contract owner
        feeRecipient = msg.sender;
    }
    
    // ==================== Core Functions ====================

    /**
     * @dev Add liquidity
     * @param amountADesired Desired amount of tokenA to add
     * @param amountBDesired Desired amount of tokenB to add
     * @param amountAMin Minimum tokenA amount (slippage protection)
     * @param amountBMin Minimum tokenB amount (slippage protection)
     * @return amountA Actual amount of tokenA added
     * @return amountB Actual amount of tokenB added
     * @return liquidity Amount of LP tokens received
     *
     * Principle:
     * 1. First addition: uses the ratio provided by the user
     * 2. Subsequent additions: must follow the pool's current ratio
     * 3. LP Token = sqrt(amountA * amountB) (first time)
     * 4. LP Token = min(amountA/reserveA, amountB/reserveB) * totalSupply (subsequent)
     */
    function addLiquidity(
        uint256 amountADesired,
        uint256 amountBDesired,
        uint256 amountAMin,
        uint256 amountBMin
    ) external nonReentrant whenNotPaused returns (
        uint256 amountA,
        uint256 amountB,
        uint256 liquidity
    ) {
        // 1. Calculate the actual token amounts needed
        (amountA, amountB) = _calculateLiquidityAmounts(
            amountADesired,
            amountBDesired,
            amountAMin,
            amountBMin
        );
        
        // 2. Transfer tokens in
        tokenA.transferFrom(msg.sender, address(this), amountA);
        tokenB.transferFrom(msg.sender, address(this), amountB);
        
        // 3. Calculate the amount of LP tokens to mint
        liquidity = _mintLiquidity(amountA, amountB);
        
        // 4. Update reserves
        _update();

        emit LiquidityAdded(msg.sender, amountA, amountB, liquidity);
    }
    
    /**
     * @dev Remove liquidity
     * @param liquidity Amount of LP tokens to burn
     * @param amountAMin Minimum tokenA amount to receive
     * @param amountBMin Minimum tokenB amount to receive
     * @return amountA Amount of tokenA received
     * @return amountB Amount of tokenB received
     *
     * Principle:
     * Returns tokens proportional to the LP token share of total supply
     * amountA = liquidity * reserveA / totalSupply
     * amountB = liquidity * reserveB / totalSupply
     */
    function removeLiquidity(
        uint256 liquidity,
        uint256 amountAMin,
        uint256 amountBMin
    ) external nonReentrant whenNotPaused returns (
        uint256 amountA,
        uint256 amountB
    ) {
        require(liquidity > 0, "Insufficient liquidity");
        
        // 1. Calculate the token amounts to return
        uint256 totalSupply = totalSupply();
        amountA = (liquidity * reserveA) / totalSupply;
        amountB = (liquidity * reserveB) / totalSupply;
        
        require(amountA >= amountAMin, "Insufficient A amount");
        require(amountB >= amountBMin, "Insufficient B amount");
        
        // 2. Burn LP tokens
        _burn(msg.sender, liquidity);
        
        // 3. Transfer tokens out
        tokenA.transfer(msg.sender, amountA);
        tokenB.transfer(msg.sender, amountB);
        
        // 4. Update reserves
        _update();

        emit LiquidityRemoved(msg.sender, amountA, amountB, liquidity);
    }
    
    /**
     * @dev Swap tokens (core function!)
     * @param tokenIn Input token address
     * @param amountIn Input amount
     * @param amountOutMin Minimum output amount (slippage protection)
     * @return amountOut Actual output amount
     *
     * Core algorithm: Constant product formula
     *
     * x * y = k
     * (x + dx) * (y - dy) = k
     *
     * Derivation:
     * dy = y - k/(x + dx)
     *    = y - xy/(x + dx)
     *    = y * dx / (x + dx)
     *
     * With fee (0.3%):
     * dy = y * (dx * 0.997) / (x + dx * 0.997)
     *
     * Example:
     * Pool: 100 ETH, 10000 USDT
     * User: swaps 10 ETH for USDT
     *
     * amountOut = 10000 * (10 * 0.997) / (100 + 10 * 0.997)
     *           = 10000 * 9.97 / 109.97
     *           = 906.6 USDT
     *
     * Price: 906.6 / 10 = 90.66 USDT/ETH (lower than initial price of 100, this is slippage)
     */
    function swap(
        address tokenIn,
        uint256 amountIn,
        uint256 amountOutMin,
        uint256 deadline
    ) external nonReentrant whenNotPaused returns (uint256 amountOut) {
        require(amountIn > 0, "Insufficient input amount");
        require(
            tokenIn == address(tokenA) || tokenIn == address(tokenB),
            "Invalid token"
        );
        require(block.timestamp <= deadline, "Transaction expired");

        // Determine input/output tokens and reserves
        bool isTokenA = tokenIn == address(tokenA);
        (IERC20 tokenInContract, IERC20 tokenOutContract) = isTokenA
            ? (tokenA, tokenB)
            : (tokenB, tokenA);
        (uint256 reserveIn, uint256 reserveOut) = isTokenA
            ? (reserveA, reserveB)
            : (reserveB, reserveA);

        // Transfer tokens in
        tokenInContract.transferFrom(msg.sender, address(this), amountIn);

        // Calculate output amount (after deducting 0.3% fee)
        amountOut = _getAmountOut(amountIn, reserveIn, reserveOut);
        require(amountOut >= amountOutMin, "Insufficient output amount");

        // Transfer tokens out
        tokenOutContract.transfer(msg.sender, amountOut);

        // Accrue protocol fee (before updating reserves)
        _accrueProtocolFee(isTokenA, amountIn);

        // Update reserves
        _update();

        emit Swap(
            msg.sender,
            tokenIn,
            address(tokenOutContract),
            amountIn,
            amountOut
        );
    }
    
    // ==================== Internal Functions ====================

    /**
     * @dev Accrue protocol fee
     * @param isTokenAInput Whether TKA is used as input
     * @param amountIn Input amount
     */
    function _accrueProtocolFee(
        bool isTokenAInput,
        uint256 amountIn
    ) private {
        // Protocol fee = input amount * protocol fee rate
        uint256 protocolFee = (amountIn * PROTOCOL_FEE_NUMERATOR) / FEE_DENOMINATOR;

        if (isTokenAInput) {
            protocolFeeB += protocolFee;
        } else {
            protocolFeeA += protocolFee;
        }
        emit ProtocolFeeAccrued(isTokenAInput ? 0 : protocolFee, isTokenAInput ? protocolFee : 0);
    }

    // ==================== Query Functions ====================

    /**
     * @dev Get swap output amount (without executing swap)
     * @param amountIn Input amount
     * @param tokenIn Input token address
     * @return amountOut Expected output amount
     */
    function getAmountOut(
        uint256 amountIn,
        address tokenIn
    ) external view returns (uint256 amountOut) {
        require(amountIn > 0, "Insufficient input amount");
        require(
            tokenIn == address(tokenA) || tokenIn == address(tokenB),
            "Invalid token"
        );
        
        bool isTokenA = tokenIn == address(tokenA);
        (uint256 reserveIn, uint256 reserveOut) = isTokenA 
            ? (reserveA, reserveB) 
            : (reserveB, reserveA);
        
        return _getAmountOut(amountIn, reserveIn, reserveOut);
    }
    
    /**
     * @dev Get the current price
     * @return priceAPerB How much tokenA 1 tokenB can buy
     * @return priceBPerA How much tokenB 1 tokenA can buy
     */
    function getPrice() external view returns (
        uint256 priceAPerB,
        uint256 priceBPerA
    ) {
        require(reserveA > 0 && reserveB > 0, "No liquidity");
        
        // Price = reserve of the other token / reserve of this token
        priceAPerB = (reserveA * 1e18) / reserveB;  // 1 B = ? A
        priceBPerA = (reserveB * 1e18) / reserveA;  // 1 A = ? B
    }
    
    /**
     * @dev Get reserves
     */
    function getReserves() external view returns (
        uint256 _reserveA,
        uint256 _reserveB
    ) {
        return (reserveA, reserveB);
    }

    /**
     * @dev Get the current TWAP snapshot
     * Usage: Call this function to save a snapshot, wait some time, then call getTWAP()
     *
     * @return snapshot Current cumulative price snapshot
     */
    function getSnapshot() external view returns (TWAPSnapshot memory snapshot) {
        snapshot = TWAPSnapshot({
            priceACumulative: priceACumulativeLast,
            priceBCumulative: priceBCumulativeLast,
            timestamp:        blockTimestampLast
        });
    }

    /**
     * @dev Calculate the TWAP (Time-Weighted Average Price) from a snapshot to now
     * @param snapshot Previously saved snapshot
     * @return twapA Average price of 1 tokenA during this period (denominated in tokenB, precision 1e18)
     * @return twapB Average price of 1 tokenB during this period (denominated in tokenA, precision 1e18)
     *
     * Formula:
     *   TWAP = (cumulative_now - cumulative_snapshot) / (time_now - time_snapshot)
     *
     * Example (pool 100 ETH / 10000 USDT, price changes to 90 ETH / 11000 USDT after 1 hour):
     *   - Start cumulative = 100 * 3600 = 360000
     *   - End cumulative ~ 122 * 3600 = 439200 (assuming linear price change)
     *   - TWAP ~ (439200 - 360000) / 3600 = 110 USDT/ETH (i.e., the average price over the interval)
     *
     * Why is TWAP safer than spot price?
     *   To manipulate TWAP, an attacker must sustain the incorrect price for the "entire observation window",
     *   which is extremely costly (requires locking large amounts of capital + enduring constant correction by arbitrageurs)
     */
    function getTWAP(
        TWAPSnapshot memory snapshot
    ) external view returns (uint256 twapA, uint256 twapB) {
        uint32 timeElapsed = blockTimestampLast - snapshot.timestamp;
        require(timeElapsed > 0, "TWAP: no time elapsed");

        // (cumulative price difference) / time difference = time-weighted average price
        twapA = (priceACumulativeLast - snapshot.priceACumulative) / timeElapsed;
        twapB = (priceBCumulativeLast - snapshot.priceBCumulative) / timeElapsed;
    }
    
    // ==================== Internal Functions ====================

    /**
     * @dev Calculate the actual liquidity amounts needed
     */
    function _calculateLiquidityAmounts(
        uint256 amountADesired,
        uint256 amountBDesired,
        uint256 amountAMin,
        uint256 amountBMin
    ) private view returns (uint256 amountA, uint256 amountB) {
        if (reserveA == 0 && reserveB == 0) {
            // First liquidity addition: use the ratio desired by the user
            return (amountADesired, amountBDesired);
        } else {
            // Subsequent additions: must follow the current pool ratio
            uint256 amountBOptimal = (amountADesired * reserveB) / reserveA;
            
            if (amountBOptimal <= amountBDesired) {
                require(amountBOptimal >= amountBMin, "Insufficient B amount");
                return (amountADesired, amountBOptimal);
            } else {
                uint256 amountAOptimal = (amountBDesired * reserveA) / reserveB;
                require(amountAOptimal <= amountADesired, "Optimal A exceeds desired");
                require(amountAOptimal >= amountAMin, "Insufficient A amount");
                return (amountAOptimal, amountBDesired);
            }
        }
    }
    
    /**
     * @dev Mint liquidity tokens
     */
    function _mintLiquidity(
        uint256 amountA,
        uint256 amountB
    ) private returns (uint256 liquidity) {
        uint256 _totalSupply = totalSupply();
        
        if (_totalSupply == 0) {
            // First liquidity addition
            // Use geometric mean: sqrt(x * y)
            liquidity = Math.sqrt(amountA * amountB) - MINIMUM_LIQUIDITY;
            
            // Mint minimum liquidity to the contract itself (permanently locked, prevents pool from being fully drained)
            // Note: Cannot mint to address(0) because OpenZeppelin's ERC20 does not allow it
            _mint(address(this), MINIMUM_LIQUIDITY);
        } else {
            // Subsequent liquidity addition
            // Mint proportional to the amounts added
            liquidity = Math.min(
                (amountA * _totalSupply) / reserveA,
                (amountB * _totalSupply) / reserveB
            );
        }
        
        require(liquidity > 0, "Insufficient liquidity minted");
        _mint(msg.sender, liquidity);
    }
    
    /**
     * @dev Calculate output amount (core algorithm)
     *
     * Formula derivation:
     * 1. Constant product: (x + dx) * (y - dy) = x * y
     * 2. Solve for dy: dy = y * dx / (x + dx)
     * 3. Deduct fee: dx_after_fee = dx * (1 - 0.003) = dx * 0.997
     * 4. Final formula: dy = y * (dx * 997) / (x * 1000 + dx * 997)
     */
    function _getAmountOut(
        uint256 amountIn,
        uint256 reserveIn,
        uint256 reserveOut
    ) private pure returns (uint256 amountOut) {
        require(reserveIn > 0 && reserveOut > 0, "Insufficient liquidity");
        
        // Deduct 0.3% fee
        uint256 amountInWithFee = amountIn * (FEE_DENOMINATOR - FEE_NUMERATOR);
        
        // Constant product formula
        uint256 numerator = amountInWithFee * reserveOut;
        uint256 denominator = (reserveIn * FEE_DENOMINATOR) + amountInWithFee;
        
        amountOut = numerator / denominator;
    }
    
    /**
     * @dev Update reserves and accumulate TWAP prices
     *
     * Accumulation logic:
     *   1. Calculate seconds since last update (timeElapsed)
     *   2. Use the old reserves (before this update) to calculate prices (not the new reserves,
     *      because new reserves reflect the just-completed trade, while we accumulate
     *      "the price the pool maintained during the past period")
     *   3. Append price * time to the cumulative variables
     *
     * Timestamp uses only the lower 32 bits (uint32), usable until ~2106,
     * overflow wraps around, subtraction still works correctly (consistent with Uniswap V2)
     */
    function _update() private {
        uint32 blockTimestamp = uint32(block.timestamp);
        uint32 timeElapsed = blockTimestamp - blockTimestampLast;  // Overflow-safe

        // Only accumulate prices when time has elapsed and the pool has liquidity
        if (timeElapsed > 0 && reserveA > 0 && reserveB > 0) {
            // Use old reserves (reserveA/B have not been overwritten by new balances yet) to calculate and accumulate prices
            // Precision: multiply by 1e18 to avoid integer division precision loss
            priceACumulativeLast += (reserveB * 1e18 / reserveA) * timeElapsed;
            priceBCumulativeLast += (reserveA * 1e18 / reserveB) * timeElapsed;

            emit TWAPUpdated(priceACumulativeLast, priceBCumulativeLast, blockTimestamp);
        }

        // Update reserves with the contract's current balance (this happens after accumulation; order matters)
        reserveA = tokenA.balanceOf(address(this));
        reserveB = tokenB.balanceOf(address(this));
        blockTimestampLast = blockTimestamp;

        emit Sync(reserveA, reserveB);
    }

    /**
     * @dev Calculate the output for a given input (accounting for fees)
     */
    function calculateSwapOutput(
    uint256 amountIn,
    address tokenIn
    ) external view returns (uint256 amountOut) {
        require(amountIn > 0, "Insufficient input amount");
        require(
            tokenIn == address(tokenA) || tokenIn == address(tokenB),
            "Invalid token"
        );
        
        bool isTokenA = tokenIn == address(tokenA);
        (uint256 reserveIn, uint256 reserveOut) = isTokenA 
            ? (reserveA, reserveB) 
            : (reserveB, reserveA);

        return _getAmountOut(amountIn, reserveIn, reserveOut);
    }

    /**
     * @dev Calculate how much input is needed to get a specified output
     */
    function calculateSwapInput(
    uint256 amountOut,
    address tokenOut
    ) external view returns (uint256 amountIn) {
        require(amountOut > 0, "Insufficient output amount");
        require(
            tokenOut == address(tokenA) || tokenOut == address(tokenB),
            "Invalid token"
        );
        
        bool isTokenA = tokenOut == address(tokenA);
        (uint256 reserveIn, uint256 reserveOut) = isTokenA 
            ? (reserveA, reserveB) 
            : (reserveB, reserveA);

        // Reverse derivation of the constant product formula
        // (x + dx) * (y - dy) = x * y
        // dx = x * dy / (y - dy)
        // Deduct fee: dx_after_fee = dx * (1 - 0.003) = dx * 0.997
        // Final formula: dx = y * (dy * 1000) / (x * 997)
        uint256 numerator = amountOut * reserveIn * FEE_DENOMINATOR;
        uint256 denominator = (reserveOut * FEE_DENOMINATOR) - amountOut;
        amountIn = numerator / denominator;
        return amountIn;
    }

    /**
     * @dev Get the k value
     */
    function getK() external view returns (uint256) {
        return reserveA * reserveB;
    }

    /**
     * @dev Calculate price impact
     * @param amountIn Input token amount
     * @param tokenIn Input token address
     * @return priceImpact Price impact in basis points (100 = 1%, 10000 = 100%)
     *
     * Core concept:
     * - Ideal output: calculated by current reserve ratio, assuming no price movement and no fees
     * - Actual output: calculated by constant product formula, includes price slippage + 0.3% fee
     * - Price impact = (ideal output - actual output) / ideal output
     *
     * Example:
     * Pool 100 ETH / 10000 USDT, swap 10 ETH for USDT
     * Ideal output = 10 * 10000 / 100 = 1000 USDT (proportional, no price change)
     * Actual output ~ 906 USDT (price moves up, you get less)
     * Price impact = (1000 - 906) / 1000 = 9.4%
     */
    function getPriceImpact(
        uint256 amountIn,
        address tokenIn
    ) external view returns (uint256 priceImpact) {
        require(amountIn > 0, "Insufficient input amount");
        require(
            tokenIn == address(tokenA) || tokenIn == address(tokenB),
            "Invalid token"
        );
        require(reserveA > 0 && reserveB > 0, "No liquidity");

        bool isTokenA = tokenIn == address(tokenA);
        (uint256 reserveIn, uint256 reserveOut) = isTokenA
            ? (reserveA, reserveB)
            : (reserveB, reserveA);

        // Ideal output: at current price ratio, ignoring price impact and fees
        uint256 idealOut = (amountIn * reserveOut) / reserveIn;

        // Actual output: includes 0.3% fee + price slippage
        uint256 actualOut = _getAmountOut(amountIn, reserveIn, reserveOut);

        // Price impact (in basis points), idealOut >= actualOut always holds
        priceImpact = ((idealOut - actualOut) * 10000) / idealOut;
    }

    // ==================== Emergency Pause Functions ====================

    /**
     * @dev Pause the contract - only owner can call
     *
     * Use cases:
     * - Critical vulnerability discovered
     * - Under attack
     * - Awaiting fix or upgrade
     *
     * When paused:
     * - swap() is disabled
     * - addLiquidity() is disabled
     * - removeLiquidity() is disabled
     * - Users can still withdraw liquidity (via a separate function)
     */
    function pause() external onlyOwner {
        _pause();
    }

    /**
     * @dev Unpause the contract - only owner can call
     *
     * Use cases:
     * - Vulnerability has been fixed
     * - Attack has been defended
     * - Security audit passed
     */
    function unpause() external onlyOwner {
        _unpause();
    }

    /**
     * @dev Emergency liquidity withdrawal - callable even when paused
     *
     * This is a safety escape hatch:
     * - Even when the contract is paused, LPs can still withdraw liquidity
     * - Prevents user funds from being permanently locked
     *
     * @param liquidity Amount of LP tokens to withdraw
     */
    function emergencyWithdraw(uint256 liquidity) external returns (uint256 amountA, uint256 amountB) {
        require(liquidity > 0, "Insufficient liquidity");
        require(balanceOf(msg.sender) >= liquidity, "Insufficient LP balance");

        // Calculate withdrawable token amounts
        uint256 totalSupply = totalSupply();
        amountA = (liquidity * reserveA) / totalSupply;
        amountB = (liquidity * reserveB) / totalSupply;

        // Burn LP tokens
        _burn(msg.sender, liquidity);

        // Update reserves (don't call _update since this is not a normal trade)
        reserveA -= amountA;
        reserveB -= amountB;

        // Transfer to user
        IERC20(tokenA).transfer(msg.sender, amountA);
        IERC20(tokenB).transfer(msg.sender, amountB);

        emit LiquidityRemoved(msg.sender, amountA, amountB, liquidity);
    }

    // ==================== Protocol Fee Management ====================

    /**
     * @dev Withdraw accumulated protocol fees
     *
     * Only the owner or fee recipient can call
     * Transfers accumulated protocol fees from pool reserves to feeRecipient
     *
     * Note: Protocol fees are virtually tracked; actual tokens are in the pool reserves.
     * Withdrawal deducts from reserves and transfers directly.
     */
    function withdrawProtocolFee() external {
        require(
            msg.sender == owner() || msg.sender == feeRecipient,
            "Not authorized"
        );

        uint256 amountA = protocolFeeA;
        uint256 amountB = protocolFeeB;

        require(amountA > 0 || amountB > 0, "No fees to withdraw");

        // Reset protocol fee counters
        protocolFeeA = 0;
        protocolFeeB = 0;

        // Transfer directly (not through reserves, since these fees are already accumulated in the pool)
        if (amountA > 0) {
            IERC20(tokenA).transfer(feeRecipient, amountA);
        }
        if (amountB > 0) {
            IERC20(tokenB).transfer(feeRecipient, amountB);
        }

        emit ProtocolFeeWithdrawn(feeRecipient, amountA, amountB);
    }

    /**
     * @dev Update the fee recipient address - only owner can call
     *
     * Use cases:
     * - Migrating to a new treasury contract
     * - Updating governance structure
     * - Changing development team
     *
     * @param newRecipient New fee recipient address
     */
    function setFeeRecipient(address newRecipient) external onlyOwner {
        require(newRecipient != address(0), "Invalid recipient");

        address oldRecipient = feeRecipient;
        feeRecipient = newRecipient;

        emit FeeRecipientUpdated(oldRecipient, newRecipient);
    }

    /**
     * @dev Query current accumulated protocol fees
     */
    function getProtocolFee() external view returns (uint256 feeA, uint256 feeB) {
        return (protocolFeeA, protocolFeeB);
    }
}
