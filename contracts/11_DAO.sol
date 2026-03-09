// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";

/**
 * @title DAO - Decentralized Autonomous Organization
 * @dev Combines all previously learned concepts: tokens, voting, auto-execution, fund management
 *
 * Core features:
 * 1. Token holders can create proposals
 * 2. Voting weight is based on token holdings
 * 3. Approved proposals can be executed
 * 4. Fund management (receiving and spending ETH)
 * 5. Timelock mechanism
 *
 * Key learning points:
 * - Complex governance logic
 * - Low-level calls (call)
 * - Timelocks
 * - Proposal lifecycle management
 * - Security considerations
 */
contract DAO is ReentrancyGuard {
    // ==================== State Variables ====================

    // Governance token
    IERC20 public governanceToken;
    
    // Proposal counter
    uint256 public proposalCount;
    
    // Proposal state enum
    enum ProposalState {
        Pending,    // Awaiting voting
        Active,     // Voting in progress
        Defeated,   // Did not pass
        Succeeded,  // Passed
        Queued,     // Queued (awaiting execution)
        Executed,   // Executed
        Canceled    // Canceled
    }
    
    // Proposal struct
    struct Proposal {
        uint256 id;                     // Proposal ID
        address proposer;               // Proposer
        string description;             // Proposal description
        address target;                 // Target contract address
        uint256 value;                  // Amount of ETH to send
        bytes data;                     // Call data
        uint256 startTime;              // Start time
        uint256 endTime;                // End time
        uint256 forVotes;               // Votes in favor
        uint256 againstVotes;           // Votes against
        uint256 abstainVotes;           // Abstention votes
        bool executed;                  // Whether executed
        bool canceled;                  // Whether canceled
        uint256 eta;                    // Estimated execution time (timelock)
    }
    
    // Vote receipt
    struct Receipt {
        bool hasVoted;                  // Whether the user has voted
        uint8 support;                  // 0=against, 1=for, 2=abstain
        uint256 votes;                  // Voting weight
    }
    
    // Proposal mapping
    mapping(uint256 => Proposal) public proposals;
    
    // Vote receipts: proposal ID => voter address => receipt
    mapping(uint256 => mapping(address => Receipt)) public receipts;
    
    // ==================== Configuration Parameters ====================

    // Voting duration (3 days)
    uint256 public constant VOTING_PERIOD = 3 days;
    
    // Voting delay (1 day) - how long after proposal creation before voting starts
    uint256 public constant VOTING_DELAY = 1 days;
    
    // Timelock delay (2 days) - how long after proposal passes before it can be executed
    uint256 public constant TIMELOCK_DELAY = 2 days;
    
    // Minimum votes required for a proposal to pass (10% of total supply)
    uint256 public constant QUORUM_PERCENTAGE = 10;
    
    // Minimum token holdings required to create a proposal (1% of total supply)
    uint256 public constant PROPOSAL_THRESHOLD_PERCENTAGE = 1;
    
    // ==================== Events ====================
    
    event ProposalCreated(
        uint256 indexed proposalId,
        address indexed proposer,
        address target,
        uint256 value,
        string description,
        uint256 startTime,
        uint256 endTime
    );
    
    event VoteCast(
        address indexed voter,
        uint256 indexed proposalId,
        uint8 support,
        uint256 votes
    );
    
    event ProposalQueued(uint256 indexed proposalId, uint256 eta);
    event ProposalExecuted(uint256 indexed proposalId);
    event ProposalCanceled(uint256 indexed proposalId);
    event FundsReceived(address indexed from, uint256 amount);
    
    // ==================== Constructor ====================
    
    constructor(address _governanceToken) {
        require(_governanceToken != address(0), "Invalid token address");
        governanceToken = IERC20(_governanceToken);
    }
    
    // ==================== Receive ETH ====================
    
    receive() external payable {
        emit FundsReceived(msg.sender, msg.value);
    }
    
    // ==================== Core Functions ====================

    /**
     * @dev Create a proposal
     * @param _target Target contract address
     * @param _value Amount of ETH to send
     * @param _data Call data
     * @param _description Proposal description
     * @return proposalId Proposal ID
     */
    function propose(
        address _target,
        uint256 _value,
        bytes memory _data,
        string memory _description
    ) public returns (uint256) {
        // Check if the proposer holds enough tokens
        uint256 proposerVotes = governanceToken.balanceOf(msg.sender);
        uint256 totalSupply = governanceToken.totalSupply();
        uint256 threshold = (totalSupply * PROPOSAL_THRESHOLD_PERCENTAGE) / 100;
        
        require(proposerVotes >= threshold, "Proposer votes below threshold");
        require(_target != address(0), "Invalid target address");
        
        // Create proposal
        proposalCount++;
        uint256 proposalId = proposalCount;
        
        uint256 startTime = block.timestamp + VOTING_DELAY;
        uint256 endTime = startTime + VOTING_PERIOD;
        
        Proposal storage proposal = proposals[proposalId];
        proposal.id = proposalId;
        proposal.proposer = msg.sender;
        proposal.description = _description;
        proposal.target = _target;
        proposal.value = _value;
        proposal.data = _data;
        proposal.startTime = startTime;
        proposal.endTime = endTime;
        
        emit ProposalCreated(
            proposalId,
            msg.sender,
            _target,
            _value,
            _description,
            startTime,
            endTime
        );
        
        return proposalId;
    }
    
    /**
     * @dev Cast a vote
     * @param _proposalId Proposal ID
     * @param _support 0=against, 1=for, 2=abstain
     */
    function castVote(uint256 _proposalId, uint8 _support) public {
        require(_support <= 2, "Invalid vote type");
        require(state(_proposalId) == ProposalState.Active, "Voting is closed");
        
        Proposal storage proposal = proposals[_proposalId];
        Receipt storage receipt = receipts[_proposalId][msg.sender];
        
        require(!receipt.hasVoted, "Already voted");
        
        // Get voting weight
        uint256 votes = governanceToken.balanceOf(msg.sender);
        require(votes > 0, "No voting power");
        
        // Record vote
        receipt.hasVoted = true;
        receipt.support = _support;
        receipt.votes = votes;
        
        // Update vote counts
        if (_support == 0) {
            proposal.againstVotes += votes;
        } else if (_support == 1) {
            proposal.forVotes += votes;
        } else {
            proposal.abstainVotes += votes;
        }
        
        emit VoteCast(msg.sender, _proposalId, _support, votes);
    }
    
    /**
     * @dev Queue a passed proposal for execution
     * @param _proposalId Proposal ID
     */
    function queue(uint256 _proposalId) public {
        require(state(_proposalId) == ProposalState.Succeeded, "Proposal not succeeded");
        
        Proposal storage proposal = proposals[_proposalId];
        uint256 eta = block.timestamp + TIMELOCK_DELAY;
        proposal.eta = eta;
        
        emit ProposalQueued(_proposalId, eta);
    }
    
    /**
     * @dev Execute a proposal
     * @param _proposalId Proposal ID
     */
    function execute(uint256 _proposalId) public payable nonReentrant {
        require(state(_proposalId) == ProposalState.Queued, "Proposal not queued");
        
        Proposal storage proposal = proposals[_proposalId];
        require(block.timestamp >= proposal.eta, "Timelock not expired");
        
        proposal.executed = true;
        
        // Execute proposal (low-level call)
        (bool success, ) = proposal.target.call{value: proposal.value}(proposal.data);
        require(success, "Proposal execution failed");
        
        emit ProposalExecuted(_proposalId);
    }
    
    /**
     * @dev Cancel a proposal (only the proposer can cancel)
     * @param _proposalId Proposal ID
     */
    function cancel(uint256 _proposalId) public {
        Proposal storage proposal = proposals[_proposalId];
        require(msg.sender == proposal.proposer, "Only proposer can cancel");
        require(!proposal.executed, "Proposal already executed");
        require(!proposal.canceled, "Proposal already canceled");
        
        proposal.canceled = true;
        
        emit ProposalCanceled(_proposalId);
    }
    
    // ==================== Query Functions ====================

    /**
     * @dev Get the proposal state
     * @param _proposalId Proposal ID
     * @return The proposal state
     */
    function state(uint256 _proposalId) public view returns (ProposalState) {
        require(_proposalId > 0 && _proposalId <= proposalCount, "Invalid proposal id");
        
        Proposal storage proposal = proposals[_proposalId];
        
        if (proposal.canceled) {
            return ProposalState.Canceled;
        }
        
        if (proposal.executed) {
            return ProposalState.Executed;
        }
        
        if (block.timestamp < proposal.startTime) {
            return ProposalState.Pending;
        }
        
        if (block.timestamp <= proposal.endTime) {
            return ProposalState.Active;
        }
        
        // After voting ends, check if proposal passed
        uint256 totalSupply = governanceToken.totalSupply();
        uint256 quorum = (totalSupply * QUORUM_PERCENTAGE) / 100;
        
        // Check if quorum is reached and for-votes exceed against-votes
        if (proposal.forVotes < quorum || proposal.forVotes <= proposal.againstVotes) {
            return ProposalState.Defeated;
        }
        
        // Proposal passed
        if (proposal.eta == 0) {
            return ProposalState.Succeeded;
        }
        
        return ProposalState.Queued;
    }
    
    /**
     * @dev Get basic proposal information
     * @param _proposalId Proposal ID
     */
    function getProposalInfo(uint256 _proposalId) public view returns (
        address proposer,
        string memory description,
        address target,
        uint256 value,
        ProposalState currentState
    ) {
        Proposal storage proposal = proposals[_proposalId];
        return (
            proposal.proposer,
            proposal.description,
            proposal.target,
            proposal.value,
            state(_proposalId)
        );
    }
    
    /**
     * @dev Get proposal voting information
     * @param _proposalId Proposal ID
     */
    function getProposalVotes(uint256 _proposalId) public view returns (
        uint256 forVotes,
        uint256 againstVotes,
        uint256 abstainVotes,
        uint256 startTime,
        uint256 endTime
    ) {
        Proposal storage proposal = proposals[_proposalId];
        return (
            proposal.forVotes,
            proposal.againstVotes,
            proposal.abstainVotes,
            proposal.startTime,
            proposal.endTime
        );
    }
    
    /**
     * @dev Get a vote receipt
     * @param _proposalId Proposal ID
     * @param _voter Voter address
     */
    function getReceipt(uint256 _proposalId, address _voter) public view returns (
        bool hasVoted,
        uint8 support,
        uint256 votes
    ) {
        Receipt storage receipt = receipts[_proposalId][_voter];
        return (receipt.hasVoted, receipt.support, receipt.votes);
    }
    
    /**
     * @dev Get the contract balance
     */
    function getBalance() public view returns (uint256) {
        return address(this).balance;
    }
}
