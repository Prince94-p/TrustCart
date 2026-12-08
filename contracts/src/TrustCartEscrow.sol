// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/**
 * @title TrustCartEscrow
 * @notice Buyer-controlled escrow contract for Polygon Amoy testnet.
 *         Enforces a per-order safety cap (0.05 POL) and requires explicit buyer confirmation to release funds.
 */
contract TrustCartEscrow {
    enum EscrowStatus {
        NONE,
        FUNDED,
        SHIPPED,
        DELIVERED,
        REFUNDED,
        DISPUTED
    }

    struct OrderEscrow {
        address buyer;
        address seller;
        uint256 amount;
        uint64 createdAt;
        EscrowStatus status;
    }

    uint256 public constant MAX_ORDER_CAP = 0.05 ether; // 0.05 POL safety cap
    uint256 public constant REFUND_DELAY = 7 days;

    address public admin;
    uint256 private _locked = 1;
    mapping(bytes32 => OrderEscrow) public escrows;

    event EscrowFunded(bytes32 indexed orderId, address indexed buyer, address indexed seller, uint256 amount);
    event OrderShipped(bytes32 indexed orderId, address indexed seller);
    event DeliveryConfirmed(bytes32 indexed orderId, address indexed buyer, uint256 amount);
    event EscrowDisputed(bytes32 indexed orderId, address indexed buyer);
    event EscrowRefunded(bytes32 indexed orderId, address indexed buyer, uint256 amount);

    modifier nonReentrant() {
        require(_locked == 1, "Reentrancy guard");
        _locked = 2;
        _;
        _locked = 1;
    }

    constructor() {
        admin = msg.sender;
    }

    function createEscrow(bytes32 orderId, address seller) external payable nonReentrant {
        require(orderId != bytes32(0), "Invalid orderId");
        require(seller != address(0) && seller != msg.sender, "Invalid seller");
        require(msg.value > 0 && msg.value <= MAX_ORDER_CAP, "Amount exceeds 0.05 POL cap");
        require(escrows[orderId].status == EscrowStatus.NONE, "Order already exists");

        escrows[orderId] = OrderEscrow({
            buyer: msg.sender,
            seller: seller,
            amount: msg.value,
            createdAt: uint64(block.timestamp),
            status: EscrowStatus.FUNDED
        });

        emit EscrowFunded(orderId, msg.sender, seller, msg.value);
    }

    function markShipped(bytes32 orderId) external {
        OrderEscrow storage o = escrows[orderId];
        require(o.status == EscrowStatus.FUNDED, "Order not in FUNDED state");
        require(msg.sender == o.seller, "Only seller can mark shipped");

        o.status = EscrowStatus.SHIPPED;
        emit OrderShipped(orderId, msg.sender);
    }

    function confirmDelivery(bytes32 orderId) external nonReentrant {
        OrderEscrow storage o = escrows[orderId];
        require(msg.sender == o.buyer, "Only buyer can release escrow");
        require(
            o.status == EscrowStatus.FUNDED || o.status == EscrowStatus.SHIPPED,
            "Invalid state for release"
        );

        o.status = EscrowStatus.DELIVERED;
        uint256 payout = o.amount;
        (bool ok, ) = payable(o.seller).call{ value: payout }("");
        require(ok, "Seller transfer failed");

        emit DeliveryConfirmed(orderId, msg.sender, payout);
    }

    function raiseDispute(bytes32 orderId) external {
        OrderEscrow storage o = escrows[orderId];
        require(msg.sender == o.buyer, "Only buyer can dispute");
        require(o.status == EscrowStatus.FUNDED || o.status == EscrowStatus.SHIPPED, "Cannot dispute now");

        o.status = EscrowStatus.DISPUTED;
        emit EscrowDisputed(orderId, msg.sender);
    }

    function claimRefund(bytes32 orderId) external nonReentrant {
        OrderEscrow storage o = escrows[orderId];
        require(msg.sender == o.buyer || msg.sender == admin, "Not authorized");
        require(
            o.status == EscrowStatus.DISPUTED ||
                (o.status == EscrowStatus.FUNDED && block.timestamp >= o.createdAt + REFUND_DELAY),
            "Refund not yet eligible"
        );

        o.status = EscrowStatus.REFUNDED;
        uint256 refundAmount = o.amount;
        (bool ok, ) = payable(o.buyer).call{ value: refundAmount }("");
        require(ok, "Buyer refund failed");

        emit EscrowRefunded(orderId, o.buyer, refundAmount);
    }
}
