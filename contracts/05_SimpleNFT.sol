// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

/**
 * @title SimpleNFT - Simple NFT Contract
 * @dev Learn the basic concepts of NFTs (Non-Fungible Tokens)
 *
 * Key learning points:
 * - The difference between NFTs and fungible tokens (each token is unique)
 * - The concept of tokenId
 * - Minting, transferring, and burning NFTs
 * - Usage of metadata URIs
 * - Ownership tracking
 *
 * Note: This is a simplified version; real projects should use OpenZeppelin's ERC721 standard
 */
contract SimpleNFT {
    string public name;
    string public symbol;
    
    uint256 private _tokenIdCounter;
    
    // NFT ownership: tokenId => owner
    mapping(uint256 => address) private _owners;
    
    // Number of NFTs owned by a user: owner => balance
    mapping(address => uint256) private _balances;
    
    // NFT metadata: tokenId => URI
    mapping(uint256 => string) private _tokenURIs;
    
    // NFT approval: tokenId => approved address
    mapping(uint256 => address) private _tokenApprovals;
    
    // Operator approval: owner => (operator => approved)
    mapping(address => mapping(address => bool)) private _operatorApprovals;
    
    // Events
    event Transfer(address indexed from, address indexed to, uint256 indexed tokenId);
    event Approval(address indexed owner, address indexed approved, uint256 indexed tokenId);
    event ApprovalForAll(address indexed owner, address indexed operator, bool approved);
    event NFTMinted(address indexed to, uint256 indexed tokenId, string tokenURI);
    
    constructor(string memory _name, string memory _symbol) {
        name = _name;
        symbol = _symbol;
        _tokenIdCounter = 0;
    }
    
    /**
     * @dev Mint an NFT
     * @param _to Recipient address
     * @param _tokenURI NFT metadata URI (typically points to a JSON file)
     */
    function mint(address _to, string memory _tokenURI) public returns (uint256) {
        require(_to != address(0), "Cannot mint to zero address");
        
        _tokenIdCounter++;
        uint256 newTokenId = _tokenIdCounter;
        
        _owners[newTokenId] = _to;
        _balances[_to] += 1;
        _tokenURIs[newTokenId] = _tokenURI;
        
        emit Transfer(address(0), _to, newTokenId);
        emit NFTMinted(_to, newTokenId, _tokenURI);
        
        return newTokenId;
    }
    
    /**
     * @dev Get the NFT owner
     */
    function ownerOf(uint256 _tokenId) public view returns (address) {
        address owner = _owners[_tokenId];
        require(owner != address(0), "Token does not exist");
        return owner;
    }
    
    /**
     * @dev Get the number of NFTs owned by an account
     */
    function balanceOf(address _owner) public view returns (uint256) {
        require(_owner != address(0), "Cannot query zero address");
        return _balances[_owner];
    }
    
    /**
     * @dev Get the metadata URI for an NFT
     */
    function tokenURI(uint256 _tokenId) public view returns (string memory) {
        require(_owners[_tokenId] != address(0), "Token does not exist");
        return _tokenURIs[_tokenId];
    }
    
    /**
     * @dev Transfer an NFT
     * @param _to Recipient address
     * @param _tokenId NFT ID
     */
    function transfer(address _to, uint256 _tokenId) public {
        require(_to != address(0), "Cannot transfer to zero address");
        require(ownerOf(_tokenId) == msg.sender, "You are not the owner");
        
        _transfer(msg.sender, _to, _tokenId);
    }
    
    /**
     * @dev Approve another address to transfer your NFT
     * @param _approved The approved address
     * @param _tokenId NFT ID
     */
    function approve(address _approved, uint256 _tokenId) public {
        address owner = ownerOf(_tokenId);
        require(msg.sender == owner, "You are not the owner");
        require(_approved != owner, "Cannot approve to current owner");
        
        _tokenApprovals[_tokenId] = _approved;
        emit Approval(owner, _approved, _tokenId);
    }
    
    /**
     * @dev Get the approved address for an NFT
     */
    function getApproved(uint256 _tokenId) public view returns (address) {
        require(_owners[_tokenId] != address(0), "Token does not exist");
        return _tokenApprovals[_tokenId];
    }
    
    /**
     * @dev Set an operator (can manage all of your NFTs)
     * @param _operator Operator address
     * @param _approved Whether to approve or revoke
     */
    function setApprovalForAll(address _operator, bool _approved) public {
        require(_operator != msg.sender, "Cannot set approval for self");
        _operatorApprovals[msg.sender][_operator] = _approved;
        emit ApprovalForAll(msg.sender, _operator, _approved);
    }
    
    /**
     * @dev Check if an address is an approved operator
     */
    function isApprovedForAll(address _owner, address _operator) public view returns (bool) {
        return _operatorApprovals[_owner][_operator];
    }
    
    /**
     * @dev Delegated NFT transfer
     * @param _from Current owner
     * @param _to Recipient
     * @param _tokenId NFT ID
     */
    function transferFrom(address _from, address _to, uint256 _tokenId) public {
        require(_to != address(0), "Cannot transfer to zero address");
        require(ownerOf(_tokenId) == _from, "From address is not the owner");
        
        // Check permissions
        require(
            msg.sender == _from ||
            getApproved(_tokenId) == msg.sender ||
            isApprovedForAll(_from, msg.sender),
            "Not authorized to transfer"
        );
        
        _transfer(_from, _to, _tokenId);
    }
    
    /**
     * @dev Internal transfer function
     */
    function _transfer(address _from, address _to, uint256 _tokenId) internal {
        _balances[_from] -= 1;
        _balances[_to] += 1;
        _owners[_tokenId] = _to;
        
        // Clear approval
        delete _tokenApprovals[_tokenId];
        
        emit Transfer(_from, _to, _tokenId);
    }
    
    /**
     * @dev Burn an NFT
     * @param _tokenId NFT ID
     */
    function burn(uint256 _tokenId) public {
        address owner = ownerOf(_tokenId);
        require(msg.sender == owner, "You are not the owner");
        
        _balances[owner] -= 1;
        delete _owners[_tokenId];
        delete _tokenURIs[_tokenId];
        delete _tokenApprovals[_tokenId];
        
        emit Transfer(owner, address(0), _tokenId);
    }
    
    /**
     * @dev Get the total supply
     */
    function totalSupply() public view returns (uint256) {
        return _tokenIdCounter;
    }
    

    /**
     * @dev Get NFT address and ID
     * @param _tokenId NFT ID
     * @return address NFT owner address
     * @return uint256 NFT ID
     */
    function getTokenAddressAndId(uint256 _tokenId) public view returns (address, uint256) {
        return (address(_owners[_tokenId]), _tokenId);
    }
}
