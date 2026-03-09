// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/access/Ownable.sol";

interface IERC721 {
    function transferFrom(address from, address to, uint256 tokenId) external;
    function ownerOf(uint256 tokenId) external view returns (address);
    function getApproved(uint256 tokenId) external view returns (address);
}
contract NFTMarketplace is Ownable {
    
    struct Listing {
        address seller;
        address token;
        uint256 tokenId;
        uint256 price;
        bool isActive;
        bool isSold;
        uint256 listingTime;
        uint256 saleTime;
    }

    struct Auction {
        address seller;
        address token;
        uint256 tokenId;
        uint256 price;
        uint256 highestBid;
        address highestBidder;
        bool isActive;
        bool isSold;
        uint256 startTime;
        uint256 endTime;
    }
    // NFT listings: address => tokenId => Listing
    mapping(address => mapping(uint256 => Listing)) public listings;

    // Auction listings: address => tokenId => Auction
    mapping(address => mapping(uint256 => Auction)) public auctions;

    

    uint256 public feePercentage = 250; // 2.5% = 250 / 10000 fee
    uint256 public collectedFees;       // Accumulated fees

    // Note: the owner variable is provided by Ownable, no need to declare it again

    event NFTListed(address indexed seller, address indexed token, uint256 indexed tokenId, uint256 price);
    event NFTBought(address indexed buyer, address indexed token, uint256 indexed tokenId, uint256 price);
    event NFTCancelled(address indexed seller, address indexed token, uint256 indexed tokenId);
    event FeesWithdrawn(address indexed owner, uint256 amount);
    event AuctionCreated(address indexed seller, address indexed token, uint256 indexed tokenId, uint256 startPrice);
    event BidPlaced(address indexed bidder, address indexed token, uint256 indexed tokenId, uint256 bidAmount);
    event AuctionEnded(address indexed seller, address indexed token, uint256 indexed tokenId, uint256 finalPrice);
    event AuctionCancelled(address indexed seller, address indexed token, uint256 indexed tokenId);

    constructor() Ownable(msg.sender) {
        // Ownable constructor sets msg.sender as owner
    }
    /**
     * @dev List an NFT for sale
     * @param token NFT contract address
     * @param tokenId NFT tokenId
     * @param price NFT price
     */
    function listNFT(address token, uint256 tokenId, uint256 price) public {
        require(price > 0, "Price must be greater than 0");
        require(token != address(0), "Invalid token address");
        require(IERC721(token).ownerOf(tokenId) == msg.sender, "You are not the owner of this NFT");
        require(IERC721(token).getApproved(tokenId) == address(this), "This contract is not approved to manage this NFT");
        require(listings[token][tokenId].isActive == false, "This NFT is already listed"); // Cannot list an already listed NFT

        listings[token][tokenId] = Listing(msg.sender, token, tokenId, price, true, false, block.timestamp, 0);
        emit NFTListed(msg.sender, token, tokenId, price);
    }

    // Buy an NFT
    function buyNFT(address token, uint256 tokenId) public payable {
        Listing storage listing = listings[token][tokenId];
        require(listing.isActive == true, "This NFT is not listed");
        require(listing.isSold == false, "This NFT is already sold");
        require(listing.seller != msg.sender, "You are the seller of this NFT");
        require(msg.value >= listing.price, "Insufficient funds");

        uint256 fee = (listing.price * feePercentage) / 10000;
        collectedFees += fee;
        uint256 amount = listing.price - fee; // Amount after fee deduction goes to seller

        // CEI pattern: update state first
        listing.isActive = false;
        listing.isSold = true;
        listing.saleTime = block.timestamp;
        
        // Then make external calls
        IERC721(token).transferFrom(listing.seller, msg.sender, tokenId);

        // Fees stay in the contract, withdrawable by owner via withdrawFees()
        // Only transfer to seller
        (bool sellerSuccess, ) = payable(listing.seller).call{value: amount}("");
        require(sellerSuccess, "Pay seller failed");

        emit NFTBought(msg.sender, token, tokenId, listing.price);
    }

    // Delist an NFT
    function cancelListing(address token, uint256 tokenId) public {
        Listing storage listing = listings[token][tokenId];
        require(listing.isActive == true, "This NFT is not listed");
        require(listing.isSold == false, "This NFT is already sold");
        require(listing.seller == msg.sender, "You are not the seller of this NFT");
        listing.isActive = false;
        emit NFTCancelled(msg.sender, token, tokenId);
    }

    /**
     * @dev Withdraw fees (only the contract owner can call)
     */
    function withdrawFees() public onlyOwner {
        require(collectedFees > 0, "No fees to withdraw");
        uint256 amount = collectedFees;
        collectedFees = 0;  // CEI pattern: update state first
        (bool success, ) = payable(owner()).call{value: amount}("");
        require(success, "Withdraw fees failed");
        emit FeesWithdrawn(owner(), amount);
    }

    /**
     * @dev Create an auction
     * @param token NFT contract address
     * @param tokenId NFT tokenId
     * @param startPrice Starting price
     * @param duration Auction duration (in seconds)
     */
    function createAuction(
        address token, 
        uint256 tokenId, 
        uint256 startPrice,
        uint256 duration
    ) public {
        require(startPrice > 0, "Start price must be greater than 0");
        require(token != address(0), "Invalid token address");
        require(duration > 0, "Duration must be greater than 0");
        require(IERC721(token).ownerOf(tokenId) == msg.sender, "You are not the owner of this NFT");
        require(IERC721(token).getApproved(tokenId) == address(this), "This contract is not approved to manage this NFT");
        require(auctions[token][tokenId].isActive == false, "This NFT is already auctioned");
        
        // Key: Transfer the NFT to the contract for escrow
        IERC721(token).transferFrom(msg.sender, address(this), tokenId);
        
        // Create auction
        auctions[token][tokenId] = Auction({
            seller: msg.sender,
            token: token,
            tokenId: tokenId,
            price: startPrice,
            highestBid: 0,
            highestBidder: address(0),
            isActive: true,
            isSold: false,
            startTime: block.timestamp,
            endTime: block.timestamp + duration
        });
        
        emit AuctionCreated(msg.sender, token, tokenId, startPrice);
    }

    /**
     * @dev Place a bid
     * @param token NFT contract address
     * @param tokenId NFT tokenId
     */
    function bid(address token, uint256 tokenId) public payable {
        Auction storage auction = auctions[token][tokenId];
        require(auction.isActive == true, "Auction is not active");
        require(auction.isSold == false, "NFT is already sold");
        require(block.timestamp < auction.endTime, "Auction has ended");
        require(msg.sender != auction.seller, "Seller cannot bid");
        
        // Bid must be at least the starting price
        require(msg.value >= auction.price, "Bid must be at least the start price");
        
        // Bid must be higher than the current highest bid
        require(msg.value > auction.highestBid, "Bid must be higher than current highest bid");
        
        // Key: Refund the previous highest bidder
        if (auction.highestBidder != address(0)) {
            // Refund the previous bid
            (bool success, ) = payable(auction.highestBidder).call{value: auction.highestBid}("");
            require(success, "Failed to refund previous bidder");
        }
        
        // Update highest bid
        auction.highestBid = msg.value;
        auction.highestBidder = msg.sender;
        
        emit BidPlaced(msg.sender, token, tokenId, msg.value);
    }

    /**
     * @dev End an auction (anyone can call)
     * @param token NFT contract address
     * @param tokenId NFT tokenId
     */
    function endAuction(address token, uint256 tokenId) public {
        Auction storage auction = auctions[token][tokenId];
        require(auction.isActive == true, "Auction is not active");
        require(auction.isSold == false, "NFT is already sold");
        require(block.timestamp >= auction.endTime, "Auction has not ended yet");
        
        // Mark as ended
        auction.isActive = false;
        auction.isSold = true;
        
        // If there was a bid
        if (auction.highestBidder != address(0)) {
            // Calculate fee
            uint256 fee = (auction.highestBid * feePercentage) / 10000;
            collectedFees += fee;
            uint256 sellerAmount = auction.highestBid - fee;
            
            // Key: Transfer NFT from contract to highest bidder
            IERC721(token).transferFrom(address(this), auction.highestBidder, tokenId);
            
            // Transfer to seller
            (bool success, ) = payable(auction.seller).call{value: sellerAmount}("");
            require(success, "Failed to pay seller");
            
            emit AuctionEnded(auction.seller, token, tokenId, auction.highestBid);
            emit NFTBought(auction.highestBidder, token, tokenId, auction.highestBid);
        } else {
            // Key: No bids placed, return NFT to seller
            IERC721(token).transferFrom(address(this), auction.seller, tokenId);
            emit AuctionCancelled(auction.seller, token, tokenId);
        }
    }
    
    /**
     * @dev Cancel an auction (only seller can cancel, and only if no bids have been placed)
     * @param token NFT contract address
     * @param tokenId NFT tokenId
     */
    function cancelAuction(address token, uint256 tokenId) public {
        Auction storage auction = auctions[token][tokenId];
        require(auction.isActive == true, "Auction is not active");
        require(auction.seller == msg.sender, "You are not the seller");
        require(auction.highestBidder == address(0), "Cannot cancel auction with bids");
        
        // Mark as canceled
        auction.isActive = false;
        
        // Key: Return NFT to seller
        IERC721(token).transferFrom(address(this), auction.seller, tokenId);
        
        emit AuctionCancelled(msg.sender, token, tokenId);
    }
}