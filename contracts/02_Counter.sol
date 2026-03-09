// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

/**
 * @title Counter - Counter Contract
 * @dev Learn about access control and modifier usage
 *
 * Key learning points:
 * - Access control: only specific users can perform certain operations
 * - Modifiers: code reuse and permission checks
 * - msg.sender: the caller's address
 * - The concept of contract ownership
 */
contract Counter {
    // State variables
    uint256 private count;
    address private owner;
    mapping(address => uint256) private userCounts; // Per-user count
    
    // Events
    event CountChanged(address indexed user, uint256 newCount);
    event OwnershipTransferred(address indexed previousOwner, address indexed newOwner);
    
    /**
     * @dev Modifier: only the contract owner can call
     */
    modifier onlyOwner() {
        require(msg.sender == owner, "Only owner can call this function");
        _; // Continue executing the function body
    }
    
    /**
     * @dev Constructor: sets the contract deployer as the owner
     */
    constructor() {
        owner = msg.sender;
        count = 0;
    }
    
    /**
     * @dev Increment the global count
     */
    function increment() public {
        count += 1;
        userCounts[msg.sender] += 1;
        emit CountChanged(msg.sender, count);
    }
    
    /**
     * @dev Decrement the global count (owner only)
     */
    function decrement() public onlyOwner {
        require(count > 0, "Count cannot be negative");
        count -= 1;
        emit CountChanged(msg.sender, count);
    }
    
    /**
     * @dev Reset the count (owner only)
     */
    function reset() public onlyOwner {
        count = 0;
        emit CountChanged(msg.sender, count);
    }
    
    /**
     * @dev Get the global count
     */
    function getCount() public view returns (uint256) {
        return count;
    }
    
    /**
     * @dev Get the caller's count
     */
    function getMyCount() public view returns (uint256) {
        return userCounts[msg.sender];
    }
    
    /**
     * @dev Get the count for a specific user
     */
    function getUserCount(address _user) public view returns (uint256) {
        return userCounts[_user];
    }
    
    /**
     * @dev Get the contract owner
     */
    function getOwner() public view returns (address) {
        return owner;
    }
    
    /**
     * @dev Transfer ownership (owner only)
     */
    function transferOwnership(address _newOwner) public onlyOwner {
        require(_newOwner != address(0), "New owner cannot be zero address");
        address oldOwner = owner;
        owner = _newOwner;
        emit OwnershipTransferred(oldOwner, _newOwner);
    }
}
