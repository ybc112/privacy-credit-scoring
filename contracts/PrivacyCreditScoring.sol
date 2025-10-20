// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/**
 * @title PrivacyCreditScoring
 * @notice 隐私保护的信用评分系统
 * @dev 使用加密技术保护用户信用数据隐私
 *
 * 功能：
 * 1. 用户提交加密的信用数据
 * 2. 系统计算信用评分（简化版本使用哈希和权重）
 * 3. 授权访问控制
 * 4. 评分历史记录
 */
contract PrivacyCreditScoring {

    // ============ 数据结构 ============

    /**
     * @notice 信用数据结构（加密存储）
     * @dev 在真实的 FHE 实现中，这些字段会使用 euint32/euint64 类型
     */
    struct CreditData {
        bytes32 incomeHash;        // 收入数据哈希
        bytes32 debtHash;          // 负债数据哈希
        bytes32 paymentHistoryHash; // 支付历史哈希
        uint256 timestamp;         // 提交时间
        bool exists;               // 数据是否存在
    }

    /**
     * @notice 信用评分结构
     */
    struct CreditScore {
        uint256 score;             // 评分（0-1000）
        uint256 timestamp;         // 计算时间
        bool isValid;              // 是否有效
    }

    // ============ 状态变量 ============

    // 用户地址 => 信用数据
    mapping(address => CreditData) private userCreditData;

    // 用户地址 => 信用评分
    mapping(address => CreditScore) private userCreditScore;

    // 用户地址 => 授权查看者地址 => 是否授权
    mapping(address => mapping(address => bool)) private viewAuthorizations;

    // 合约所有者
    address public owner;

    // 评分权重（简化版本）
    uint256 public constant INCOME_WEIGHT = 35;
    uint256 public constant DEBT_WEIGHT = 35;
    uint256 public constant PAYMENT_HISTORY_WEIGHT = 30;

    // ============ 事件 ============

    event CreditDataSubmitted(address indexed user, uint256 timestamp);
    event CreditScoreCalculated(address indexed user, uint256 timestamp);
    event AuthorizationGranted(address indexed user, address indexed viewer);
    event AuthorizationRevoked(address indexed user, address indexed viewer);

    // ============ 修饰器 ============

    modifier onlyOwner() {
        require(msg.sender == owner, "Only owner can call this function");
        _;
    }

    modifier hasData(address user) {
        require(userCreditData[user].exists, "No credit data found");
        _;
    }

    // ============ 构造函数 ============

    constructor() {
        owner = msg.sender;
    }

    // ============ 核心功能 ============

    /**
     * @notice 提交加密的信用数据
     * @dev 在生产环境中，这里会使用 FHE 加密的数据
     * @param _incomeHash 收入数据的哈希
     * @param _debtHash 负债数据的哈希
     * @param _paymentHistoryHash 支付历史的哈希
     */
    function submitCreditData(
        bytes32 _incomeHash,
        bytes32 _debtHash,
        bytes32 _paymentHistoryHash
    ) external {
        require(_incomeHash != bytes32(0), "Invalid income hash");
        require(_debtHash != bytes32(0), "Invalid debt hash");
        require(_paymentHistoryHash != bytes32(0), "Invalid payment history hash");

        userCreditData[msg.sender] = CreditData({
            incomeHash: _incomeHash,
            debtHash: _debtHash,
            paymentHistoryHash: _paymentHistoryHash,
            timestamp: block.timestamp,
            exists: true
        });

        emit CreditDataSubmitted(msg.sender, block.timestamp);
    }

    /**
     * @notice 计算信用评分
     * @dev 简化版本：使用哈希值的数值表示进行计算
     *      在真实 FHE 实现中，会直接在加密数据上进行同态运算
     */
    function calculateCreditScore() external hasData(msg.sender) {
        CreditData memory data = userCreditData[msg.sender];

        // 简化的评分计算：使用哈希值的最后4字节作为数值
        uint256 incomeScore = _hashToScore(data.incomeHash) * INCOME_WEIGHT / 100;
        uint256 debtScore = _hashToScore(data.debtHash) * DEBT_WEIGHT / 100;
        uint256 paymentScore = _hashToScore(data.paymentHistoryHash) * PAYMENT_HISTORY_WEIGHT / 100;

        uint256 totalScore = incomeScore + debtScore + paymentScore;

        // 确保评分在 0-1000 范围内
        if (totalScore > 1000) {
            totalScore = 1000;
        }

        userCreditScore[msg.sender] = CreditScore({
            score: totalScore,
            timestamp: block.timestamp,
            isValid: true
        });

        emit CreditScoreCalculated(msg.sender, block.timestamp);
    }

    /**
     * @notice 授权他人查看自己的信用评分
     * @param _viewer 被授权查看者的地址
     */
    function grantViewAuthorization(address _viewer) external {
        require(_viewer != address(0), "Invalid viewer address");
        require(_viewer != msg.sender, "Cannot authorize yourself");

        viewAuthorizations[msg.sender][_viewer] = true;

        emit AuthorizationGranted(msg.sender, _viewer);
    }

    /**
     * @notice 撤销查看授权
     * @param _viewer 被撤销授权的地址
     */
    function revokeViewAuthorization(address _viewer) external {
        viewAuthorizations[msg.sender][_viewer] = false;

        emit AuthorizationRevoked(msg.sender, _viewer);
    }

    /**
     * @notice 查看信用评分（需要授权或本人）
     * @param _user 要查看的用户地址
     * @return score 信用评分
     * @return timestamp 计算时间
     */
    function viewCreditScore(address _user)
        external
        view
        hasData(_user)
        returns (uint256 score, uint256 timestamp)
    {
        require(
            msg.sender == _user ||
            viewAuthorizations[_user][msg.sender] ||
            msg.sender == owner,
            "Not authorized to view this score"
        );

        CreditScore memory userScore = userCreditScore[_user];
        require(userScore.isValid, "Credit score not calculated yet");

        return (userScore.score, userScore.timestamp);
    }

    /**
     * @notice 检查是否已提交信用数据
     * @param _user 用户地址
     * @return 是否存在数据
     */
    function hasSubmittedData(address _user) external view returns (bool) {
        return userCreditData[_user].exists;
    }

    /**
     * @notice 检查是否已计算评分
     * @param _user 用户地址
     * @return 是否已计算评分
     */
    function hasCalculatedScore(address _user) external view returns (bool) {
        return userCreditScore[_user].isValid;
    }

    /**
     * @notice 检查查看授权
     * @param _user 数据所有者
     * @param _viewer 查看者
     * @return 是否已授权
     */
    function isAuthorized(address _user, address _viewer) external view returns (bool) {
        return viewAuthorizations[_user][_viewer];
    }

    // ============ 内部函数 ============

    /**
     * @notice 将哈希值转换为评分（0-1000）
     * @dev 简化实现：取哈希的最后4字节转换为数值
     * @param _hash 输入哈希
     * @return 评分值
     */
    function _hashToScore(bytes32 _hash) private pure returns (uint256) {
        // 取哈希的最后4字节
        uint256 value = uint256(uint32(uint256(_hash)));
        // 映射到 0-1000 范围
        return (value % 1001);
    }

    /**
     * @notice 获取用户信用数据的时间戳（仅供查询）
     * @param _user 用户地址
     * @return 数据提交时间
     */
    function getDataTimestamp(address _user)
        external
        view
        hasData(_user)
        returns (uint256)
    {
        require(
            msg.sender == _user || msg.sender == owner,
            "Not authorized"
        );
        return userCreditData[_user].timestamp;
    }
}
