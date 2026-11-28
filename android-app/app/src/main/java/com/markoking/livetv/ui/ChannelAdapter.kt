package com.markoking.livetv.ui

import android.content.res.ColorStateList
import android.view.LayoutInflater
import android.view.View
import android.view.ViewGroup
import androidx.core.content.ContextCompat
import androidx.recyclerview.widget.DiffUtil
import androidx.recyclerview.widget.ListAdapter
import androidx.recyclerview.widget.RecyclerView
import coil.load
import com.markoking.livetv.R
import com.markoking.livetv.databinding.ItemChannelCardBinding
import com.markoking.livetv.model.ChannelStatus
import com.markoking.livetv.model.RawChannel

class ChannelAdapter(
    private val onChannelClick: (RawChannel) -> Unit,
    private val onFavoriteToggle: (RawChannel) -> Unit
) : ListAdapter<RawChannel, ChannelAdapter.ChannelViewHolder>(DiffCallback) {

    var activeChannelKey: String? = null
        set(value) {
            val prev = field
            field = value
            if (prev != null) {
                val prevIdx = currentList.indexOfFirst { it.uniqueKey() == prev }
                if (prevIdx >= 0) notifyItemChanged(prevIdx)
            }
            if (value != null) {
                val nextIdx = currentList.indexOfFirst { it.uniqueKey() == value }
                if (nextIdx >= 0) notifyItemChanged(nextIdx)
            }
        }

    var favoriteIds: Set<String> = emptySet()
        set(value) {
            field = value
            notifyDataSetChanged()
        }

    private val statusMap = mutableMapOf<String, ChannelStatus>()

    fun setChannelStatuses(updates: Map<String, ChannelStatus>) {
        statusMap.clear()
        statusMap.putAll(updates)
        notifyDataSetChanged()
    }

    fun updateSingleStatus(key: String, status: ChannelStatus) {
        if (statusMap[key] == status) return
        statusMap[key] = status
        val idx = currentList.indexOfFirst { it.uniqueKey() == key }
        if (idx >= 0) {
            notifyItemChanged(idx)
        }
    }

    override fun onCreateViewHolder(parent: ViewGroup, viewType: Int): ChannelViewHolder {
        val binding = ItemChannelCardBinding.inflate(
            LayoutInflater.from(parent.context),
            parent,
            false
        )
        return ChannelViewHolder(binding)
    }

    override fun onBindViewHolder(holder: ChannelViewHolder, position: Int) {
        holder.bind(getItem(position))
    }

    inner class ChannelViewHolder(
        private val binding: ItemChannelCardBinding
    ) : RecyclerView.ViewHolder(binding.root) {

        fun bind(channel: RawChannel) {
            val ctx = binding.root.context
            val isActive = channel.uniqueKey() == activeChannelKey
            val isFav = channel.id in favoriteIds
            val status = statusMap[channel.uniqueKey()] ?: ChannelStatus.CHECKING

            binding.tvChannelName.text = channel.name
            binding.tvCategoryLabel.text = channel.mainCategory.replaceFirstChar { it.uppercase() }
            binding.liveBadge.visibility = if (isActive) View.VISIBLE else View.GONE

            val (statusLabel, statusColorRes) = when (status) {
                ChannelStatus.ONLINE -> "Online" to R.color.marko_green
                ChannelStatus.OFFLINE -> "Offline" to R.color.marko_red
                ChannelStatus.CHECKING -> "Check" to R.color.marko_amber
            }
            val resolvedColor = ContextCompat.getColor(ctx, statusColorRes)
            binding.tvChannelStatus.text = statusLabel
            binding.tvChannelStatus.setTextColor(resolvedColor)
            binding.viewStatusDot.backgroundTintList = ColorStateList.valueOf(resolvedColor)
            binding.ivChannelLogo.alpha = if (status == ChannelStatus.OFFLINE) 0.55f else 1.0f

            binding.btnFavStar.setImageResource(
                if (isFav) R.drawable.ic_star_24 else R.drawable.ic_star_border_24
            )
            binding.btnFavStar.setColorFilter(
                ContextCompat.getColor(
                    ctx,
                    if (isFav) R.color.marko_cyan else R.color.marko_muted
                )
            )
            binding.btnFavStar.setOnClickListener { onFavoriteToggle(channel) }

            binding.cardRoot.strokeColor = ContextCompat.getColor(
                ctx,
                if (isActive) R.color.marko_cyan else R.color.marko_border
            )
            binding.cardRoot.strokeWidth = if (isActive) 4 else 2

            binding.ivChannelLogo.load(channel.logo) {
                crossfade(true)
                placeholder(R.drawable.splash_logo)
                error(R.drawable.splash_logo)
            }

            binding.root.setOnClickListener { onChannelClick(channel) }
        }
    }

    object DiffCallback : DiffUtil.ItemCallback<RawChannel>() {
        override fun areItemsTheSame(oldItem: RawChannel, newItem: RawChannel): Boolean =
            oldItem.id == newItem.id && oldItem.network == newItem.network

        override fun areContentsTheSame(oldItem: RawChannel, newItem: RawChannel): Boolean =
            oldItem == newItem
    }
}
