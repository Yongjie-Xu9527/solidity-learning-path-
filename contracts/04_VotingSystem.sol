// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

interface ISimpleToken{
    function balanceOf(address account) external view returns (uint256);
}
/**
 * @title VotingSystem - Voting System Contract
 * @dev Learn complex business logic and data structures
 *
 * Key learning points:
 * - Usage of structs
 * - Combined use of arrays and mappings
 * - Time control (block.timestamp)
 * - Complex state management
 * - Voting permission control
 */
contract VotingSystem {
    // Proposal struct
    struct Proposal {
        uint256 id;
        string description;
        uint256 voteCount;
        uint256 startTime;
        uint256 endTime;
        bool executed;
        address proposer;
    }
    
    // Voter information
    struct Voter {
        bool hasVoted;
        uint256 votedProposalId;
        uint256 weight; // Voting weight
    }
    
    address public admin;
    uint256 public proposalCount;
    ISimpleToken public governanceToken;
    
    // Proposal mapping
    mapping(uint256 => Proposal) public proposals;
    
    // Vote records: proposal ID => (voter address => vote info)
    mapping(uint256 => mapping(address => Voter)) public votes;
    
    // Registered voters
    mapping(address => bool) public registeredVoters;
    
    // Events
    event ProposalCreated(uint256 indexed proposalId, string description, address proposer);
    event Voted(uint256 indexed proposalId, address indexed voter, uint256 weight);
    event ProposalExecuted(uint256 indexed proposalId);
    event VoterRegistered(address indexed voter);
    
    modifier onlyAdmin() {
        require(msg.sender == admin, "Only admin can call this");
        _;
    }
    
    modifier onlyRegistered() {
        require(registeredVoters[msg.sender], "You must be registered to vote");
        _;
    }
    
    constructor(address _governanceToken) {
        admin = msg.sender;
        registeredVoters[msg.sender] = true; // Admin is automatically registered
        governanceToken = ISimpleToken(_governanceToken);
    }
    
    /**
     * @dev Register a voter
     * @param _voter Voter address
     */
    function registerVoter(address _voter) public onlyAdmin {
        require(!registeredVoters[_voter], "Voter already registered");
        registeredVoters[_voter] = true;
        emit VoterRegistered(_voter);
    }
    
    /**
     * @dev Create a proposal
     * @param _description Proposal description
     * @param _durationInMinutes Voting duration in minutes
     */
    function createProposal(
        string memory _description,
        uint256 _durationInMinutes
    ) public onlyRegistered returns (uint256) {
        require(bytes(_description).length > 0, "Description cannot be empty");
        require(_durationInMinutes > 0, "Duration must be positive");
        
        proposalCount++;
        uint256 proposalId = proposalCount;
        
        proposals[proposalId] = Proposal({
            id: proposalId,
            description: _description,
            voteCount: 0,
            startTime: block.timestamp,
            endTime: block.timestamp + (_durationInMinutes * 1 minutes),
            executed: false,
            proposer: msg.sender
        });
        
        emit ProposalCreated(proposalId, _description, msg.sender);
        return proposalId;
    }
    
    /**
     * @dev Cast a vote
     * @param _proposalId Proposal ID
     */
    function vote(uint256 _proposalId) public onlyRegistered {
        require(_proposalId > 0 && _proposalId <= proposalCount, "Invalid proposal ID");
        
        Proposal storage proposal = proposals[_proposalId];
        require(block.timestamp >= proposal.startTime, "Voting has not started");
        require(block.timestamp <= proposal.endTime, "Voting has ended");
        require(!proposal.executed, "Proposal already executed");
        
        Voter storage voter = votes[_proposalId][msg.sender];
        require(!voter.hasVoted, "You have already voted");
        
        // Set voting weight (simplified here; in practice can be based on token holdings, etc.)
        uint256 weight = governanceToken.balanceOf(msg.sender);
        require(weight > 0, "You must hold tokens to vote");

        voter.hasVoted = true;
        voter.votedProposalId = _proposalId;
        voter.weight = weight;
        
        proposal.voteCount += weight;
        
        emit Voted(_proposalId, msg.sender, weight);
    }
    
    /**
     * @dev Execute a proposal (mark as executed)
     * @param _proposalId Proposal ID
     */
    function executeProposal(uint256 _proposalId) public onlyAdmin {
        require(_proposalId > 0 && _proposalId <= proposalCount, "Invalid proposal ID");
        
        Proposal storage proposal = proposals[_proposalId];
        require(block.timestamp > proposal.endTime, "Voting is still ongoing");
        require(!proposal.executed, "Proposal already executed");
        
        proposal.executed = true;
        emit ProposalExecuted(_proposalId);
    }
    
    /**
     * @dev Get proposal information
     */
    function getProposal(uint256 _proposalId) public view returns (
        uint256 id,
        string memory description,
        uint256 voteCount,
        uint256 startTime,
        uint256 endTime,
        bool executed,
        address proposer
    ) {
        require(_proposalId > 0 && _proposalId <= proposalCount, "Invalid proposal ID");
        Proposal memory proposal = proposals[_proposalId];
        return (
            proposal.id,
            proposal.description,
            proposal.voteCount,
            proposal.startTime,
            proposal.endTime,
            proposal.executed,
            proposal.proposer
        );
    }
    
    /**
     * @dev Check if a user has already voted
     */
    function hasVoted(uint256 _proposalId, address _voter) public view returns (bool) {
        return votes[_proposalId][_voter].hasVoted;
    }
    
    /**
     * @dev Check if a proposal's voting is still active
     */
    function isVotingActive(uint256 _proposalId) public view returns (bool) {
        require(_proposalId > 0 && _proposalId <= proposalCount, "Invalid proposal ID");
        Proposal memory proposal = proposals[_proposalId];
        return block.timestamp >= proposal.startTime && 
               block.timestamp <= proposal.endTime && 
               !proposal.executed;
    }
}
