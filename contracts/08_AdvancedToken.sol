// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import "@openzeppelin/contracts/token/ERC20/extensions/ERC20Burnable.sol";
import "@openzeppelin/contracts/token/ERC20/extensions/ERC20Pausable.sol";
import "@openzeppelin/contracts/access/Ownable.sol";

/**
 * @title AdvancedToken - Token with Advanced Features
 * @dev Learn about OpenZeppelin extension functionality
 */
 contract AdvancedToken is  ERC20, ERC20Burnable, ERC20Pausable, Ownable {
    constructor(uint256 initialSupply) ERC20("AdvancedToken", "ADT") Ownable(msg.sender) {
        _mint(msg.sender, initialSupply);
    }
    // Mint tokens
    function mint(address to, uint256 amount) public onlyOwner {
        _mint(to, amount);
    }
    // Burn tokens
    function burn(uint256 amount) public override {
        super.burn(amount);
    }
    // Pause token transfers
    function pause() public onlyOwner {
        _pause();
    }
    // Unpause token transfers
    function unpause() public onlyOwner {
        _unpause();
    }
    // Update token balances
    function _update(address from, address to, uint256 amount) internal override(ERC20, ERC20Pausable) {
        super._update(from, to, amount);
    }
    // Transfer ownership (this function is optional; it inherits Ownable's transferOwnership by default)
    function transferOwnership(address newOwner) public override onlyOwner {
        super.transferOwnership(newOwner);
    }

 }  