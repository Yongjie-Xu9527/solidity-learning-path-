// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

/**
 * @title BasicStorage - Basic Storage Contract
 * @dev This is the simplest smart contract, designed to understand:
 * 1. State variable storage
 * 2. Function visibility
 * 3. The difference between read and write operations (view vs non-view)
 *
 * Key learning points:
 * - State variables are stored on the blockchain and require gas fees
 * - View functions only read data and do not consume gas (when called externally)
 * - Modifying state requires sending a transaction and paying gas
 */
contract BasicStorage {
    // State variables: data stored on the blockchain
    uint256 private storedNumber;
    string private storedText;
    
    // Events: used to log contract activity, can be listened to by the frontend
    event NumberUpdated(uint256 oldNumber, uint256 newNumber);
    event TextUpdated(string oldText, string newText);
    
    /**
     * @dev Constructor: executed once when the contract is deployed
     * @param _initialNumber The initial number
     */
    constructor(uint256 _initialNumber) {
        storedNumber = _initialNumber;
        storedText = "Hello Web3!";
    }
    
    /**
     * @dev Store a number
     * @param _number The number to store
     */
    function setNumber(uint256 _number) public {
        uint256 oldNumber = storedNumber;
        storedNumber = _number;
        emit NumberUpdated(oldNumber, _number);
    }
    
    /**
     * @dev Read the stored number
     * @return The currently stored number
     */
    function getNumber() public view returns (uint256) {
        return storedNumber;
    }
    
    /**
     * @dev Store text
     * @param _text The text to store
     */
    function setText(string memory _text) public {
        string memory oldText = storedText;
        storedText = _text;
        emit TextUpdated(oldText, _text);
    }
    
    /**
     * @dev Read the stored text
     * @return The currently stored text
     */
    function getText() public view returns (string memory) {
        return storedText;
    }
    
    /**
     * @dev Increment the number by 1
     */
    function increment() public {
        storedNumber += 1;
        emit NumberUpdated(storedNumber - 1, storedNumber);
    }
    
    /**
     * @dev Decrement the number by 1
     */
    function decrement() public {
        require(storedNumber > 0, "Number cannot be negative");
        storedNumber -= 1;
        emit NumberUpdated(storedNumber + 1, storedNumber);
    }
}
