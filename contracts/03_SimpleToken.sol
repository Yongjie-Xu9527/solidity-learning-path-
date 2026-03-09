// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

/**
 * @title SimpleToken - Simple Token Contract
 * @dev Learn the basic concepts of ERC20 tokens
 *
 * Key learning points:
 * - Token minting and burning
 * - Balance management (usage of mappings)
 * - Token transfer logic
 * - Approval and delegated transfers (allowance mechanism)
 * - This is a simplified version; real projects should use OpenZeppelin's ERC20 standard
 */
contract SimpleToken {
    // Token basic information
    string public name;
    string public symbol;
    uint8 public decimals;
    uint256 public totalSupply;
    
    // Balance mapping: address => balance
    mapping(address => uint256) private balances;
    
    // Allowance mapping: owner => (spender => amount)
    mapping(address => mapping(address => uint256)) private allowances;
    
    address public owner;
    
    // Events
    event Transfer(address indexed from, address indexed to, uint256 value);
    event Approval(address indexed owner, address indexed spender, uint256 value);
    event Mint(address indexed to, uint256 amount);
    event Burn(address indexed from, uint256 amount);
    
    /**
     * @dev Constructor: create the token
     * @param _name Token name
     * @param _symbol Token symbol
     * @param _initialSupply Initial supply
     */
    constructor(
        string memory _name,
        string memory _symbol,
        uint256 _initialSupply
    ) {
        name = _name;
        symbol = _symbol;
        decimals = 18; // Standard 18 decimal places
        owner = msg.sender;
        
        // Allocate the initial supply to the deployer
        _mint(msg.sender, _initialSupply);
    }
    
    /**
     * @dev Get account balance
     */
    function balanceOf(address _account) public view returns (uint256) {
        return balances[_account];
    }
    
    /**
     * @dev Transfer tokens
     * @param _to Recipient address
     * @param _amount Transfer amount
     */
    function transfer(address _to, uint256 _amount) public returns (bool) {
        require(_to != address(0), "Cannot transfer to zero address");
        require(balances[msg.sender] >= _amount, "Insufficient balance");
        
        balances[msg.sender] -= _amount;
        balances[_to] += _amount;
        
        emit Transfer(msg.sender, _to, _amount);
        return true;
    }
    
    /**
     * @dev Approve another address to spend your tokens
     * @param _spender The address authorized to spend
     * @param _amount The approved amount
     */
    function approve(address _spender, uint256 _amount) public returns (bool) {
        require(_spender != address(0), "Cannot approve zero address");
        
        allowances[msg.sender][_spender] = _amount;
        
        emit Approval(msg.sender, _spender, _amount);
        return true;
    }
    
    /**
     * @dev Query the allowance
     */
    function allowance(address _owner, address _spender) public view returns (uint256) {
        return allowances[_owner][_spender];
    }
    
    /**
     * @dev Delegated transfer: use tokens that someone has approved for you
     * @param _from Token owner
     * @param _to Recipient address
     * @param _amount Transfer amount
     */
    function transferFrom(
        address _from,
        address _to,
        uint256 _amount
    ) public returns (bool) {
        require(_to != address(0), "Cannot transfer to zero address");
        require(balances[_from] >= _amount, "Insufficient balance");
        require(allowances[_from][msg.sender] >= _amount, "Insufficient allowance");
        
        balances[_from] -= _amount;
        balances[_to] += _amount;
        allowances[_from][msg.sender] -= _amount;
        
        emit Transfer(_from, _to, _amount);
        return true;
    }
    
    /**
     * @dev Mint new tokens (owner only)
     * @param _to Recipient address
     * @param _amount Amount to mint
     */
    function mint(address _to, uint256 _amount) public {
        require(msg.sender == owner, "Only owner can mint");
        _mint(_to, _amount);
    }
    
    /**
     * @dev Internal mint function
     */
    function _mint(address _to, uint256 _amount) internal {
        require(_to != address(0), "Cannot mint to zero address");
        
        totalSupply += _amount;
        balances[_to] += _amount;
        
        emit Mint(_to, _amount);
        emit Transfer(address(0), _to, _amount);
    }
    
    /**
     * @dev Burn tokens
     * @param _amount Amount to burn
     */
    function burn(uint256 _amount) public {
        require(balances[msg.sender] >= _amount, "Insufficient balance to burn");
        
        balances[msg.sender] -= _amount;
        totalSupply -= _amount;
        
        emit Burn(msg.sender, _amount);
        emit Transfer(msg.sender, address(0), _amount);
    }
}
